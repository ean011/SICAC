package com.empresa.combustible

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.View
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricManager.Authenticators
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import org.json.JSONObject

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var progressBar: ProgressBar
    private lateinit var loadingOverlay: LinearLayout
    private lateinit var errorContainer: LinearLayout
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
    private var initialLoadDone: Boolean = false

    @Volatile
    private var bioStatus: String = "IDLE"

    @Volatile
    private var bioError: String = ""

    private val appUrl =
        "https://script.google.com/macros/s/AKfycbxDwXlZkoWLXNFqHqRzz2XdxN_7449lq0E4To3NlSKO3bRH62U2Thn5cvoaWBwElngueQ/exec"

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val data = result.data
        val uris = if (result.resultCode == RESULT_OK && data != null) {
            WebChromeClient.FileChooserParams.parseResult(result.resultCode, data)
        } else {
            null
        }
        fileUploadCallback?.onReceiveValue(uris)
        fileUploadCallback = null
    }

    inner class AndroidBiometricBridge {
        @JavascriptInterface
        fun isAvailable(): Boolean {
            val manager = BiometricManager.from(this@MainActivity)
            val bioCheck = manager.canAuthenticate(
                Authenticators.BIOMETRIC_STRONG or Authenticators.BIOMETRIC_WEAK
            )
            if (bioCheck == BiometricManager.BIOMETRIC_SUCCESS) {
                return true
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                val credCheck = manager.canAuthenticate(
                    Authenticators.BIOMETRIC_STRONG or
                        Authenticators.BIOMETRIC_WEAK or
                        Authenticators.DEVICE_CREDENTIAL
                )
                return credCheck == BiometricManager.BIOMETRIC_SUCCESS
            }
            return false
        }

        @JavascriptInterface
        fun authenticate(dni: String) {
            bioStatus = "PENDING"
            bioError = ""
            runOnUiThread {
                lanzarBiometria(dni)
            }
        }

        @JavascriptInterface
        fun pollResult(): String {
            val status = bioStatus
            val msg = bioError
            if (status == "SUCCESS" || status == "ERROR") {
                bioStatus = "IDLE"
                bioError = ""
            }
            return JSONObject()
                .put("status", status)
                .put("message", msg)
                .toString()
        }
    }

    private fun lanzarBiometria(dni: String) {
        val manager = BiometricManager.from(this)
        val hasBiometric =
            manager.canAuthenticate(Authenticators.BIOMETRIC_STRONG or Authenticators.BIOMETRIC_WEAK) ==
                BiometricManager.BIOMETRIC_SUCCESS
        val hasDeviceCredential =
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.R &&
                manager.canAuthenticate(
                    Authenticators.BIOMETRIC_STRONG or
                        Authenticators.BIOMETRIC_WEAK or
                        Authenticators.DEVICE_CREDENTIAL
                ) == BiometricManager.BIOMETRIC_SUCCESS

        if (!hasBiometric && !hasDeviceCredential) {
            reportarResultadoBiometria(
                false,
                "Configura una huella digital o PIN de bloqueo en tu teléfono Android."
            )
            return
        }

        val executor = ContextCompat.getMainExecutor(this)
        val prompt = BiometricPrompt(
            this,
            executor,
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                    super.onAuthenticationSucceeded(result)
                    reportarResultadoBiometria(true, "")
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    super.onAuthenticationError(errorCode, errString)
                    val msg = if (errorCode == BiometricPrompt.ERROR_USER_CANCELED ||
                        errorCode == BiometricPrompt.ERROR_NEGATIVE_BUTTON ||
                        errorCode == BiometricPrompt.ERROR_CANCELED
                    ) {
                        "Validación biométrica cancelada."
                    } else {
                        errString.toString()
                    }
                    reportarResultadoBiometria(false, msg)
                }
            }
        )

        val promptBuilder = BiometricPrompt.PromptInfo.Builder()
            .setTitle("Validar identidad")
            .setSubtitle(if (dni.isNotBlank()) "DNI: $dni" else "Control de Combustible")

        if (hasBiometric) {
            promptBuilder
                .setAllowedAuthenticators(Authenticators.BIOMETRIC_STRONG or Authenticators.BIOMETRIC_WEAK)
                .setNegativeButtonText("Cancelar")
        } else {
            promptBuilder.setAllowedAuthenticators(
                Authenticators.BIOMETRIC_STRONG or
                    Authenticators.BIOMETRIC_WEAK or
                    Authenticators.DEVICE_CREDENTIAL
            )
        }

        prompt.authenticate(promptBuilder.build())
    }

    private fun reportarResultadoBiometria(exito: Boolean, mensajeError: String) {
        bioError = mensajeError
        bioStatus = if (exito) "SUCCESS" else "ERROR"

        val safeMsg = JSONObject.quote(mensajeError)
        val js = "if (typeof window.onAndroidBiometricResult === 'function') { window.onAndroidBiometricResult(${if (exito) "true" else "false"}, $safeMsg); }"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        window.statusBarColor = Color.parseColor("#164e55")

        webView = findViewById(R.id.webView)
        progressBar = findViewById(R.id.progressBar)
        loadingOverlay = findViewById(R.id.loadingOverlay)
        errorContainer = findViewById(R.id.errorContainer)
        val retryButton: Button = findViewById(R.id.btnRetry)

        webView.setLayerType(View.LAYER_TYPE_HARDWARE, null)

        retryButton.setOnClickListener {
            errorContainer.visibility = View.GONE
            loadingOverlay.alpha = 1f
            loadingOverlay.visibility = View.VISIBLE
            initialLoadDone = false
            webView.visibility = View.VISIBLE
            webView.reload()
        }

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        with(webView.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = true
            javaScriptCanOpenWindowsAutomatically = true
            setSupportMultipleWindows(false)
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            useWideViewPort = true
            loadWithOverviewMode = true
        }

        webView.addJavascriptInterface(AndroidBiometricBridge(), "AndroidBiometric")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val url = request?.url?.toString() ?: return false
                val host = request.url.host ?: ""
                val isInternal = host.endsWith("script.google.com") ||
                    host.endsWith("script.googleusercontent.com") ||
                    host.endsWith("accounts.google.com")

                if (isInternal) {
                    return false
                }

                return try {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    true
                } catch (_: Exception) {
                    false
                }
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    ocultarSplashInicial()
                    webView.visibility = View.GONE
                    errorContainer.visibility = View.VISIBLE
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                ocultarBannerGoogle(view)
                view?.postDelayed({ ocultarBannerGoogle(view) }, 400)
                ocultarSplashInicial()
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                if (newProgress >= 15) {
                    ocultarBannerGoogle(view)
                }
                if (newProgress >= 90) {
                    ocultarSplashInicial()
                }
                if (newProgress < 100) {
                    progressBar.visibility = View.VISIBLE
                    progressBar.progress = newProgress
                } else {
                    progressBar.visibility = View.GONE
                }
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = filePathCallback
                return try {
                    val intent = fileChooserParams?.createIntent()
                        ?: Intent(Intent.ACTION_GET_CONTENT).apply { type = "*/*" }
                    fileChooserLauncher.launch(intent)
                    true
                } catch (_: Exception) {
                    fileUploadCallback = null
                    false
                }
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })

        if (savedInstanceState != null) {
            webView.restoreState(savedInstanceState)
            ocultarSplashInicial()
        } else {
            webView.loadUrl(appUrl)
        }
    }

    private fun ocultarSplashInicial() {
        if (initialLoadDone) return
        initialLoadDone = true
        loadingOverlay.animate()
            .alpha(0f)
            .setDuration(180)
            .withEndAction { loadingOverlay.visibility = View.GONE }
            .start()
    }

    private fun ocultarBannerGoogle(targetView: WebView?) {
        val wv = targetView ?: return
        val currentUrl = wv.url ?: ""
        if (!currentUrl.contains("script.google.com")) return
        val js = "(function(){if(!document.getElementById('gas-hide-banner-style')){var st=document.createElement('style');st.id='gas-hide-banner-style';st.textContent='#warning,.warning-bar,.warning-banner-bar,.warning-banner,#warning-bar-table>tbody>tr:first-child:not(:last-child){display:none!important;height:0!important;max-height:0!important;min-height:0!important;padding:0!important;margin:0!important;border:0!important;overflow:hidden!important;visibility:hidden!important;}html,body,#warning-bar-table,iframe#sandboxFrame{height:100%!important;margin:0!important;padding:0!important;}';(document.head||document.documentElement).appendChild(st);}function h(){var els=document.querySelectorAll('#warning,.warning-bar,.warning-banner-bar,.warning-banner');for(var i=0;i<els.length;i++){var el=els[i];el.style.setProperty('display','none','important');var tr=el.closest('tr');if(tr&&!tr.querySelector('#sandboxFrame')){tr.style.setProperty('display','none','important');tr.style.setProperty('height','0px','important');}}var sf=document.getElementById('sandboxFrame');if(sf){sf.style.setProperty('height','100%','important');}}h();if(!window.__gasBannerObserver&&document.documentElement){window.__gasBannerObserver=new MutationObserver(h);window.__gasBannerObserver.observe(document.documentElement,{childList:true,subtree:true});}})();"
        wv.evaluateJavascript(js, null)
    }

    override fun onPause() {
        super.onPause()
        CookieManager.getInstance().flush()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }
}
