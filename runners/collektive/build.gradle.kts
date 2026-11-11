import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jetbrains.kotlin.gradle.targets.js.dsl.ExperimentalMainFunctionArgumentsDsl

plugins {
  alias(libs.plugins.kotlin.multiplatform)
  alias(libs.plugins.kotlin.serialization)
  alias(libs.plugins.collektive)
  alias(libs.plugins.ktlint)
}

val nativeTargetName = "linuxNative"
val mainPackage = "aggbench.collektive"
val artifactsDirectory = layout.buildDirectory.dir("runners")

kotlin {
  compilerOptions {
    allWarningsAsErrors = true
  }

  jvm {
    compilerOptions {
      jvmTarget = JvmTarget.JVM_21
    }
  }

  js {
    nodejs {
      @OptIn(ExperimentalMainFunctionArgumentsDsl::class)
      passProcessArgvToMainFunction()
    }
    binaries.executable()
    useEsModules()
  }

  val hostIsArm64 = System.getProperty("os.arch") in setOf("aarch64", "arm64")
  val nativeTarget = if (hostIsArm64) linuxArm64(nativeTargetName) else linuxX64(nativeTargetName)
  nativeTarget.binaries.executable {
    entryPoint = "$mainPackage.main"
    baseName = "collektive-native"
  }

  sourceSets {
    commonMain.dependencies {
      implementation(libs.clikt)
      implementation(libs.collektive.dsl)
      implementation(libs.collektive.stdlib)
      implementation(libs.kotlinx.io.core)
      implementation(libs.kotlinx.serialization.cbor)
      implementation(libs.kotlinx.serialization.json)
    }
    commonTest.dependencies {
      implementation(kotlin("test"))
    }
  }
}

ktlint {
  version = libs.versions.ktlint.asProvider()
}

tasks.register<Jar>("jvmFatJar") {
  group = "build"
  description = "Assembles the self-contained JVM runner."
  archiveFileName = "collektive-jvm.jar"
  destinationDirectory = artifactsDirectory
  manifest {
    attributes["Main-Class"] = "$mainPackage.MainKt"
  }
  duplicatesStrategy = DuplicatesStrategy.EXCLUDE
  exclude("module-info.class", "META-INF/versions/*/module-info.class", "META-INF/*.SF", "META-INF/*.DSA", "META-INF/*.RSA")
  from(tasks.named<Jar>("jvmJar").map { jar -> zipTree(jar.archiveFile) })
  from(configurations.named("jvmRuntimeClasspath").map { classpath -> classpath.map(::zipTree) })
}
