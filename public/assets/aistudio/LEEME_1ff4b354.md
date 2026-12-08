# Control de Combustible — Proyecto APK Android

Este proyecto envuelve tu Web App de Google Apps Script en una aplicación Android nativa con WebView, manteniendo intacta tu conexión con Google Sheets.

- **URL configurada:** https://script.google.com/macros/s/AKfycbxDwXlZkoWLXNFqHqRzz2XdxN_7449lq0E4To3NlSKO3bRH62U2Thn5cvoaWBwElngueQ/exec
- **ID de paquete:** com.empresa.combustible

## Opción 1: Obtener el archivo .apk sin instalar Android Studio (GitHub)

1. Crea un repositorio nuevo (puede ser privado) en https://github.com/new.
2. Sube todo el contenido de esta carpeta al repositorio (asegúrate de incluir la carpeta oculta `.github`).
3. En GitHub, entra a la pestaña **Actions** y selecciona **Compilar APK Android** (o haz clic en **Run workflow**).
4. Al terminar (~2-3 minutos), entra a la ejecución completada y descarga el archivo en la sección **Artifacts**.
5. Descomprime el archivo descargado y pasa `app-debug.apk` a los teléfonos Android para instalarlo.

## Opción 2: Compilar en tu computadora con Android Studio

1. Abre esta carpeta desde Android Studio (**File > Open**).
2. Espera a que Gradle sincronice las dependencias.
3. Ve al menú **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
4. El archivo generado quedará en `app/build/outputs/apk/debug/app-debug.apk`.
