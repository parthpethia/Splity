import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

fun readEnvProp(key: String, defaultValue: String): String {
    val envFiles = listOf(
        rootProject.file("../.env.local"),
        rootProject.file("../.env")
    )
    for (file in envFiles) {
        if (file.exists()) {
            val props = Properties()
            file.inputStream().use { props.load(it) }
            val value = props.getProperty(key)?.trim()?.removeSurrounding("\"")
            if (!value.isNullOrEmpty()) return value
        }
    }
    return System.getenv(key)?.takeIf { it.isNotBlank() } ?: defaultValue
}

android {
    namespace = "app.splity.android"
    compileSdk = 36
    ndkVersion = "28.2.13676358"

    defaultConfig {
        applicationId = "app.splity.android"
        minSdk = 26
        targetSdk = 36
        versionCode = 3
        versionName = "1.0.2"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"

        ndk {
            debugSymbolLevel = "SYMBOL_TABLE"
        }

        val supabaseUrl = readEnvProp(
            "NEXT_PUBLIC_SUPABASE_URL",
            "https://jowlnufmcuorkddqlvqs.supabase.co"
        )
        val supabaseKey = readEnvProp(
            "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
            "sb_publishable_Lre6GyzewmufBwDV8oQ5Bw_zggWPZSt"
        )
        buildConfigField("String", "SUPABASE_URL", "\"$supabaseUrl\"")
        buildConfigField("String", "SUPABASE_PUBLISHABLE_KEY", "\"$supabaseKey\"")
        buildConfigField("String", "PROD_API_BASE_URL", "\"https://splitsy.pethiya.com\"")
    }

    val keystorePropsFile = rootProject.file("keystore.properties")
    signingConfigs {
        if (keystorePropsFile.exists()) {
            val ksProps = Properties()
            keystorePropsFile.inputStream().use { ksProps.load(it) }
            create("release") {
                val storeFilePath = ksProps.getProperty("storeFile")?.trim()
                if (!storeFilePath.isNullOrEmpty()) {
                    storeFile = rootProject.file(storeFilePath)
                }
                storePassword = ksProps.getProperty("storePassword")
                keyAlias = ksProps.getProperty("keyAlias")
                keyPassword = ksProps.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
        }
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            if (keystorePropsFile.exists()) {
                signingConfig = signingConfigs.getByName("release")
            }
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

    buildFeatures {
        compose = true
        buildConfig = true
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.ui)
    implementation(libs.androidx.ui.graphics)
    implementation(libs.androidx.ui.tooling.preview)
    implementation(libs.androidx.material3)
    implementation(libs.androidx.material.icons.extended)
    implementation(libs.androidx.navigation.compose)
    implementation(libs.androidx.datastore.preferences)
    implementation(libs.okhttp)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.zxing.core)

    testImplementation(libs.junit)
    debugImplementation(libs.androidx.ui.tooling)
}
