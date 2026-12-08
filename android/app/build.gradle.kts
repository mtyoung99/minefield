plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Each GitHub build gets a higher version number, so a new APK installs over the old one.
val buildNumber = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()

// The game itself is the web app at the top of the repo (index.html, js/, fonts/).
// It is copied into the app at build time, so the web version and the Android app never drift apart.
val webDir = layout.buildDirectory.dir("generated/web")
val copyWeb by tasks.registering(Sync::class) {
    from(rootProject.projectDir.parentFile) {
        include("index.html", "js/**", "fonts/**", "icons/**", "icon-192.png")
    }
    into(webDir.map { it.dir("www") })
}

android {
    namespace = "io.github.mtyoung99.minefield"
    compileSdk = 35

    defaultConfig {
        applicationId = "io.github.mtyoung99.minefield"
        minSdk = 26
        targetSdk = 35
        versionCode = buildNumber
        versionName = "1.0.$buildNumber"
    }

    signingConfigs {
        // Personal signing key kept in the repo so every build can update the installed app.
        create("release") {
            storeFile = file("minefield.keystore")
            storePassword = "minefield-app"
            keyAlias = "minefield"
            keyPassword = "minefield-app"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
    }

    sourceSets["main"].assets.srcDir(webDir)

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

tasks.named("preBuild") { dependsOn(copyWeb) }

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
