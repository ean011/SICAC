import JSZip from 'jszip';

export interface AndroidApkConfig {
  appName: string;
  packageId: string;
  webAppUrl: string;
  primaryColor: string;
  accentColor: string;
}

function sanitizePackageId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9.]/g, '')
    .split('.')
    .filter(Boolean)
    .map((seg) => (/^[a-z]/.test(seg) ? seg : `app${seg}`));
  if (cleaned.length < 2) {
    return 'com.empresa.combustible';
  }
  return cleaned.join('.');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, "\\'");
}

async function buildAndroidApkZip(config: AndroidApkConfig): Promise<Uint8Array> {
  const zip = new JSZip();
  const safePackage = sanitizePackageId(config.packageId);
  const packagePath = safePackage.replace(/\./g, '/');
  const safeAppName = config.appName.trim() || 'Control de Combustible';
  const safeUrl = config.webAppUrl.trim();
  const primaryHex = /^#[0-9a-fA-F]{6}$/.test(config.primaryColor)
    ? config.primaryColor
    : '#164e55';
  const accentHex = /^#[0-9a-fA-F]{6}$/.test(config.accentColor)
    ? config.accentColor
    : '#f57c00';

  // GitHub Actions workflow to compile APK in the cloud without Android Studio
  zip.file(
    '.github/workflows/build-apk.yml',
    `name: Compilar APK Android

on:
  workflow_dispatch:
  push:
    branches: [ main, master ]

jobs:
  build-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Descargar codigo
        uses: actions/checkout@v4

      - name: Configurar Java 17
        uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: '17'

      - name: Configurar Android SDK y licencias
        run: |
          SDK_DIR="\${ANDROID_HOME:-/usr/local/lib/android/sdk}"
          echo "sdk.dir=\$SDK_DIR" > local.properties
          SDK_BIN="\$SDK_DIR/cmdline-tools/latest/bin/sdkmanager"
          if [ ! -x "\$SDK_BIN" ]; then
            SDK_BIN="\$(command -v sdkmanager || true)"
          fi
          if [ -n "\$SDK_BIN" ]; then
            yes | "\$SDK_BIN" --sdk_root="\$SDK_DIR" --licenses || true
            "\$SDK_BIN" --sdk_root="\$SDK_DIR" "platforms;android-34" "build-tools;34.0.0" || true
          fi

      - name: Configurar Gradle
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '8.7'

      - name: Compilar APK Debug
        run: gradle assembleDebug --no-daemon

      - name: Subir APK instalable
        uses: actions/upload-artifact@v4
        with:
          name: ${safeAppName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-apk
          path: app/build/outputs/apk/debug/*.apk
`
  );

  zip.file(
    'LEEME.md',
    `# ${safeAppName} — Proyecto APK Android

Este proyecto envuelve tu Web App de Google Apps Script en una aplicación Android nativa con WebView, manteniendo intacta tu conexión con Google Sheets.

- **URL configurada:** ${safeUrl}
- **ID de paquete:** ${safePackage}

## Opción 1: Obtener el archivo .apk sin instalar Android Studio (GitHub)

1. Crea un repositorio nuevo (puede ser privado) en https://github.com/new.
2. Sube todo el contenido de esta carpeta al repositorio (asegúrate de incluir la carpeta oculta \`.github\`).
3. En GitHub, entra a la pestaña **Actions** y selecciona **Compilar APK Android** (o haz clic en **Run workflow**).
4. Al terminar (~2-3 minutos), entra a la ejecución completada y descarga el archivo en la sección **Artifacts**.
5. Descomprime el archivo descargado y pasa \`app-debug.apk\` a los teléfonos Android para instalarlo.

## Opción 2: Compilar en tu computadora con Android Studio

1. Abre esta carpeta desde Android Studio (**File > Open**).
2. Espera a que Gradle sincronice las dependencias.
3. Ve al menú **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
4. El archivo generado quedará en \`app/build/outputs/apk/debug/app-debug.apk\`.
`
  );

  zip.file(
    'settings.gradle.kts',
    `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "ControlCombustible"
include(":app")
`
  );

  zip.file(
    'build.gradle.kts',
    `plugins {
    id("com.android.application") version "8.5.2" apply false
    id("org.jetbrains.kotlin.android") version "1.9.24" apply false
}
`
  );

  zip.file(
    'gradle.properties',
    `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`
  );

  zip.file(
    'app/build.gradle.kts',
    `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${safePackage}"
    compileSdk = 34

    defaultConfig {
        applicationId = "${safePackage}"
        minSdk = 21
        targetSdk = 34
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.2")
    implementation("androidx.biometric:biometric:1.1.0")
}
`
  );

  zip.file('app/proguard-rules.pro', `# Reglas base de ProGuard\n`);

  zip.file(
    'app/src/main/AndroidManifest.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.USE_BIOMETRIC" />

    <application
        android:allowBackup="true"
        android:hardwareAccelerated="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.ControlCombustible"
        android:usesCleartextTraffic="false">
        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|keyboardHidden"
            android:exported="true"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>

</manifest>
`
  );

  zip.file(
    `app/src/main/java/${packagePath}/MainActivity.kt`,
    `package ${safePackage}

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

    private val appUrl = "${safeUrl.replace('"', ' ')}"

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
            .setSubtitle(if (dni.isNotBlank()) "DNI: \$dni" else "Control de Combustible")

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
        val js = "if (typeof window.onAndroidBiometricResult === 'function') { window.onAndroidBiometricResult(\${if (exito) "true" else "false"}, \$safeMsg); }"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        window.statusBarColor = Color.parseColor("${primaryHex}")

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
`
  );

  zip.file(
    'app/src/main/res/layout/activity_main.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@color/brand_background">

    <WebView
        android:id="@+id/webView"
        android:layout_width="match_parent"
        android:layout_height="match_parent" />

    <ProgressBar
        android:id="@+id/progressBar"
        style="?android:attr/progressBarStyleHorizontal"
        android:layout_width="match_parent"
        android:layout_height="4dp"
        android:layout_gravity="top"
        android:indeterminate="false"
        android:max="100"
        android:progressTint="@color/brand_accent"
        android:visibility="gone" />

    <LinearLayout
        android:id="@+id/loadingOverlay"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:background="@color/brand_primary"
        android:gravity="center"
        android:orientation="vertical"
        android:padding="24dp">

        <ImageView
            android:layout_width="84dp"
            android:layout_height="84dp"
            android:contentDescription="@string/app_name"
            android:src="@mipmap/ic_launcher" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp"
            android:text="@string/app_name"
            android:textColor="#FFFFFF"
            android:textSize="20sp"
            android:textStyle="bold" />

        <ProgressBar
            android:layout_width="32dp"
            android:layout_height="32dp"
            android:layout_marginTop="20dp"
            android:indeterminateTint="@color/brand_accent" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:gravity="center"
            android:text="@string/loading_text"
            android:textColor="#CBE5E7"
            android:textSize="13sp" />
    </LinearLayout>

    <LinearLayout
        android:id="@+id/errorContainer"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        android:gravity="center"
        android:orientation="vertical"
        android:padding="24dp"
        android:visibility="gone">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:gravity="center"
            android:text="@string/offline_title"
            android:textColor="#0F172A"
            android:textSize="18sp"
            android:textStyle="bold" />

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:gravity="center"
            android:text="@string/offline_subtitle"
            android:textColor="#475569"
            android:textSize="14sp" />

        <Button
            android:id="@+id/btnRetry"
            android:layout_width="wrap_content"
            android:layout_height="48dp"
            android:layout_marginTop="20dp"
            android:backgroundTint="@color/brand_primary"
            android:paddingLeft="24dp"
            android:paddingRight="24dp"
            android:text="@string/retry_button"
            android:textColor="#FFFFFF" />
    </LinearLayout>

</FrameLayout>
`
  );

  zip.file(
    'app/src/main/res/values/strings.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${escapeXml(safeAppName)}</string>
    <string name="loading_text">Conectando con ${escapeXml(safeAppName)}…</string>
    <string name="offline_title">Sin conexión con el servidor</string>
    <string name="offline_subtitle">Verifica tu señal de datos o Wi-Fi para sincronizar con Google Sheets.</string>
    <string name="retry_button">Reintentar</string>
</resources>
`
  );

  zip.file(
    'app/src/main/res/values/colors.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="brand_primary">${primaryHex}</color>
    <color name="brand_accent">${accentHex}</color>
    <color name="brand_background">#EEF1F3</color>
</resources>
`
  );

  zip.file(
    'app/src/main/res/values/themes.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.ControlCombustible" parent="Theme.AppCompat.Light.NoActionBar">
        <item name="colorPrimary">@color/brand_primary</item>
        <item name="colorPrimaryDark">@color/brand_primary</item>
        <item name="colorAccent">@color/brand_accent</item>
        <item name="android:statusBarColor">@color/brand_primary</item>
    </style>
</resources>
`
  );

  // Adaptive icon vectors for Android 8+ and mipmap fallback
  const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
</adaptive-icon>
`;
  zip.file('app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml', adaptiveXml);
  zip.file('app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml', adaptiveXml);

  zip.file(
    'app/src/main/res/drawable/ic_launcher_background.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="${primaryHex}"
        android:pathData="M0,0h108v108h-108z" />
</vector>
`
  );

  zip.file(
    'app/src/main/res/drawable/ic_launcher_foreground.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="108dp"
    android:height="108dp"
    android:viewportWidth="108"
    android:viewportHeight="108">
    <path
        android:fillColor="${accentHex}"
        android:pathData="M27,18 L81,18 A9,9 0 0,1 90,27 L90,81 A9,9 0 0,1 81,90 L27,90 A9,9 0 0,1 18,81 L18,27 A9,9 0 0,1 27,18 Z" />
    <path
        android:fillColor="#F1F5F7"
        android:pathData="M29,21.5 L79,21.5 A7.5,7.5 0 0,1 86.5,29 L86.5,79 A7.5,7.5 0 0,1 79,86.5 L29,86.5 A7.5,7.5 0 0,1 21.5,79 L21.5,29 A7.5,7.5 0 0,1 29,21.5 Z" />
    <path
        android:fillColor="#111827"
        android:pathData="M29,73 L62,73 A1.5,1.5 0 0,1 63.5,74.5 L63.5,77.5 A1.5,1.5 0 0,1 62,79 L29,79 A1.5,1.5 0 0,1 27.5,77.5 L27.5,74.5 A1.5,1.5 0 0,1 29,73 Z" />
    <path
        android:fillColor="#111827"
        android:pathData="M36,29 L55,29 A5,5 0 0,1 60,34 L60,74 L31,74 L31,34 A5,5 0 0,1 36,29 Z" />
    <path
        android:fillColor="#F1F5F7"
        android:pathData="M38,35 L53,35 A2.2,2.2 0 0,1 55.2,37.2 L55.2,48.8 A2.2,2.2 0 0,1 53,51 L38,51 A2.2,2.2 0 0,1 35.8,48.8 L35.8,37.2 A2.2,2.2 0 0,1 38,35 Z" />
    <path
        android:fillColor="${accentHex}"
        android:pathData="M40,41.5 L51,41.5 A1.5,1.5 0 0,1 52.5,43 L52.5,43 A1.5,1.5 0 0,1 51,44.5 L40,44.5 A1.5,1.5 0 0,1 38.5,43 L38.5,43 A1.5,1.5 0 0,1 40,41.5 Z" />
    <path
        android:fillColor="#00000000"
        android:strokeColor="#111827"
        android:strokeWidth="4.2"
        android:strokeLineCap="round"
        android:strokeLineJoin="round"
        android:pathData="M60,47 L64,47 Q68,47 68,51 L68,67 A5.5,5.5 0 0,0 79,67 L79,44 Q79,40 76,37 L71,32" />
    <path
        android:fillColor="#111827"
        android:pathData="M67,30 L73,28 L78,34 L72,37 Z" />
</vector>
`
  );

  return zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
}

export async function generateAndroidApkZipBytes(
  config: AndroidApkConfig
): Promise<Uint8Array> {
  return buildAndroidApkZip(config);
}

export async function generateAndroidApkZip(
  config: AndroidApkConfig
): Promise<Blob> {
  const bytes = await buildAndroidApkZip(config);
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'application/zip' });
}
