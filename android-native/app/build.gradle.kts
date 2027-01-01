plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.google.devtools.ksp)
}

val institutionalOrigin = "https://pvfmyvymhwrwaqtzmmho.supabase.co"
val supabaseUrl = providers.environmentVariable("GESTION_SUPABASE_URL").orElse(institutionalOrigin)
val debugLegacyOrigin = providers.environmentVariable("GESTION_ANDROID_LEGACY_SUPABASE_URL").orElse("")
val oauthClient = providers.environmentVariable("GESTION_ANDROID_OAUTH_CLIENT_ID").orElse("")
val authOrigin = providers.environmentVariable("GESTION_ANDROID_AUTH_ORIGIN").orElse("")
val httpsOrigin = Regex("https://[A-Za-z0-9.-]+(?::[0-9]{1,5})?")
require(supabaseUrl.get().matches(httpsOrigin) && (authOrigin.get().isEmpty() || authOrigin.get().matches(httpsOrigin)))
require(debugLegacyOrigin.get().isEmpty() || debugLegacyOrigin.get() == supabaseUrl.get()) {
    "El origen histórico confirmado debe coincidir con el Supabase de la APK de pruebas."
}
require(oauthClient.get().isEmpty() == authOrigin.get().isEmpty())
require(oauthClient.get().isEmpty() || oauthClient.get().matches(Regex("[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}")))
val publishableKey = providers.gradleProperty("gestionSupabasePublishableKey")
    .orElse(providers.environmentVariable("GESTION_SUPABASE_PUBLISHABLE_KEY"))
    .orElse("sb_publishable_Z0L0W1X2dA4yWq3DpizirA_8krnA0Rf")
require(publishableKey.get().isEmpty() || publishableKey.get().matches(Regex("sb_publishable_[A-Za-z0-9_-]+"))) {
    "Configura una clave publicable de Supabase."
}

val qaOrigin = "https://fkogpzvwmvgaidgbwgwq.supabase.co"
val qaDocumentRoot = "https://gestion-docente-qa.pinkredwood32.chatgpt.site/costa-2027/"
val releaseDocumentRoot = "https://pablojuk.github.io/gestion_docente/"
val qaUpdateBuild = providers.gradleProperty("gestionQaUpdateBuild").orNull
require(qaUpdateBuild == null || qaUpdateBuild in setOf("13", "14", "15"))
val qaCandidate = providers.environmentVariable("GESTION_ANDROID_QA_CANDIDATE").orNull == "true"
val documentRoot = providers.environmentVariable("GESTION_ANDROID_DOCUMENT_ROOT").orElse(
    when (supabaseUrl.get()) {
        qaOrigin -> qaDocumentRoot
        institutionalOrigin -> releaseDocumentRoot
        else -> ""
    }
)
require(documentRoot.get().isBlank() || when (supabaseUrl.get()) {
    qaOrigin -> documentRoot.get() == qaDocumentRoot
    institutionalOrigin -> documentRoot.get() == releaseDocumentRoot
    else -> false
}) { "Usa el portal documental aprobado para el origen de Supabase." }
if (qaCandidate) {
    require(supabaseUrl.get() == qaOrigin && documentRoot.get() == qaDocumentRoot) {
        "El candidato de pruebas requiere el proyecto y la web de QA."
    }
    require(!providers.environmentVariable("GESTION_SUPABASE_PUBLISHABLE_KEY").orNull.isNullOrBlank() &&
        !providers.gradleProperty("gestionSupabasePublishableKey").isPresent) {
        "Indica la clave publicable de QA mediante GESTION_SUPABASE_PUBLISHABLE_KEY."
    }
    require(oauthClient.get().isNotBlank() && oauthClient.get() != "00000000-0000-0000-0000-000000000000" &&
        authOrigin.get().isNotBlank() && authOrigin.get() != "https://gd-android-auth-portal.gd-android-auth-portal.workers.dev") {
        "Indica el cliente OAuth registrado y el portal HTTPS de QA."
    }
}

android {
    namespace = "com.example"
    compileSdk = 36
    buildToolsVersion = "36.0.0"

    defaultConfig {
        applicationId = "ec.edu.ueeh.gestiondocente"
        minSdk = 26
        targetSdk = 36
        versionCode = if (qaCandidate) 2 + (qaUpdateBuild ?: "13").toInt() else 15
        versionName = if (qaCandidate) "0.1.${qaUpdateBuild ?: "13"}" else "1.0.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        buildConfigField("String", "DOCUMENT_WEB_ROOT", "\"${documentRoot.get()}\"")
        buildConfigField("boolean", "DOCUMENT_QA_LINKS", (supabaseUrl.get() == qaOrigin).toString())
        buildConfigField("String", "SUPABASE_URL", "\"${supabaseUrl.get()}\"")
        buildConfigField("String", "ANDROID_OAUTH_CLIENT_ID", "\"${oauthClient.get()}\"")
        buildConfigField("String", "ANDROID_AUTH_ORIGIN", "\"${authOrigin.get()}\"")
        buildConfigField("String", "SUPABASE_PUBLISHABLE_KEY", "\"${publishableKey.get()}\"")
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".pruebas"
            if (supabaseUrl.get() == qaOrigin) versionNameSuffix = "-qa"
            buildConfigField("String", "QA_SIMULATION_PERIOD", if (supabaseUrl.get() == qaOrigin) "\"PER-2027-2028\"" else "\"\"")
            buildConfigField("String", "LEGACY_SUPABASE_URL", "\"${debugLegacyOrigin.get()}\"")
        }
        release {
            buildConfigField("String", "QA_SIMULATION_PERIOD", "\"\"")
            buildConfigField("String", "LEGACY_SUPABASE_URL", "\"$institutionalOrigin\"")
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures {
        compose = true
        buildConfig = true
    }
    testOptions { unitTests { isIncludeAndroidResources = true } }
}

// La distribución institucional no puede compilarse con el acceso provisional de debug.
val verifyInstitutionalReleaseConfig = tasks.register("verifyInstitutionalReleaseConfig") {
    doLast {
        require(supabaseUrl.get() == institutionalOrigin) {
            "La versión institucional requiere el proyecto Supabase autorizado."
        }
        require(authOrigin.get() == "https://gd-android-auth-portal.gd-android-auth-portal.workers.dev") {
            "La versión institucional requiere el portal HTTPS aprobado."
        }
        require(oauthClient.get().isNotEmpty() && oauthClient.get() != "00000000-0000-0000-0000-000000000000") {
            "Configura el cliente OAuth institucional antes de generar release."
        }
        require(publishableKey.get().isNotEmpty()) { "Configura la clave publicable del proyecto." }
    }
}
tasks.matching { it.name == "preReleaseBuild" }.configureEach {
    dependsOn(verifyInstitutionalReleaseConfig)
}

kotlin {
    jvmToolchain(21)
    compilerOptions.jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
}

ksp { arg("room.schemaLocation", "$projectDir/schemas") }

dependencies {
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.activity.compose)
    implementation("androidx.biometric:biometric:1.1.0")
    implementation(libs.androidx.compose.material.icons.core)
    implementation(libs.androidx.compose.material.icons.extended)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.room.ktx)
    implementation("net.zetetic:sqlcipher-android:4.21.0")
    implementation("androidx.sqlite:sqlite:2.7.0")
    ksp(libs.androidx.room.compiler)
    implementation(libs.androidx.datastore.preferences)
    implementation("androidx.work:work-runtime-ktx:2.10.5")
    implementation(libs.kotlinx.coroutines.android)
    testImplementation(libs.androidx.compose.ui.test.junit4)
    testImplementation(libs.androidx.core)
    testImplementation(libs.androidx.junit)
    testImplementation(libs.junit)
    testImplementation(libs.kotlinx.coroutines.test)
    testImplementation(libs.robolectric)
    androidTestImplementation(platform(libs.androidx.compose.bom))
    androidTestImplementation(libs.androidx.compose.ui.test.junit4)
    androidTestImplementation(libs.androidx.espresso.core)
    androidTestImplementation(libs.androidx.junit)
    androidTestImplementation(libs.androidx.runner)
    debugImplementation(libs.androidx.compose.ui.test.manifest)
    debugImplementation(libs.androidx.compose.ui.tooling)
}
