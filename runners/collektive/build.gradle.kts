import org.jetbrains.kotlin.gradle.dsl.JvmTarget
import org.jetbrains.kotlin.gradle.plugin.mpp.DisableCacheInKotlinVersion
import org.jetbrains.kotlin.gradle.plugin.mpp.KotlinNativeCacheApi
import org.jetbrains.kotlin.gradle.plugin.mpp.KotlinNativeTarget
import org.jetbrains.kotlin.gradle.plugin.mpp.NativeBuildType
import org.jetbrains.kotlin.gradle.targets.js.dsl.ExperimentalMainFunctionArgumentsDsl

buildscript {
  dependencyLocking {
    lockAllConfigurations()
  }
}

plugins {
  alias(libs.plugins.kotlin.multiplatform)
  alias(libs.plugins.kotlin.serialization)
  alias(libs.plugins.collektive)
  alias(libs.plugins.ktlint)
}

dependencyLocking {
  lockAllConfigurations()
}

val nativeTargetName = "linuxNative"
val mainPackage = "aggbench.collektive"
val specDirectory = layout.projectDirectory.dir("../../spec")

val generateSpecLocation =
  tasks.register("generateSpecLocation") {
    description = "Exposes the location of the shared specification to the tests."
    val packageName = mainPackage
    val specPath = specDirectory.asFile.canonicalPath
    val outputDirectory = layout.buildDirectory.dir("generated/specLocation")
    inputs.property("specPath", specPath)
    outputs.dir(outputDirectory)
    doLast {
      val source = outputDirectory.get().file("${packageName.replace('.', '/')}/SpecLocation.kt").asFile
      source.parentFile.mkdirs()
      source.writeText("package $packageName\n\nconst val SPEC_DIRECTORY = \"$specPath\"\n")
    }
  }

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
      passCliArgumentsToMainFunction()
      testTask {
        nodeJsArgs += "--expose-gc"
        useMocha {
          timeout = "60s"
        }
      }
    }
    binaries.executable()
  }

  val hostIsArm64 = System.getProperty("os.arch") in setOf("aarch64", "arm64")
  val nativeTarget = if (hostIsArm64) linuxArm64(nativeTargetName) else linuxX64(nativeTargetName)
  nativeTarget.binaries {
    executable {
      entryPoint = "$mainPackage.main"
      baseName = "collektive-native"
    }
    configureEach {
      // The toolchain sysroot links libcrypt, which recent distributions no longer ship.
      linkerOpts("-Wl,--as-needed")
      @OptIn(KotlinNativeCacheApi::class)
      disableNativeCache(
        DisableCacheInKotlinVersion.`2_4_10`,
        "the cached Clikt and Clikt-Mordant libraries define the same symbol and fail to link",
      )
    }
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
    commonTest {
      kotlin.srcDir(generateSpecLocation)
      dependencies {
        implementation(kotlin("test"))
      }
    }
  }
}

ktlint {
  version = libs.versions.ktlint.asProvider()
  filter {
    exclude { element -> element.file.startsWith(layout.buildDirectory.get().asFile) }
  }
}

val jvmFatJar =
  tasks.register<Jar>("jvmFatJar") {
    group = "build"
    description = "Assembles the self-contained JVM runner."
    archiveFileName = "collektive-jvm.jar"
    manifest {
      attributes["Main-Class"] = "$mainPackage.MainKt"
    }
    duplicatesStrategy = DuplicatesStrategy.EXCLUDE
    exclude("module-info.class", "META-INF/versions/*/module-info.class", "META-INF/*.SF", "META-INF/*.DSA", "META-INF/*.RSA")
    from(tasks.named<Jar>("jvmJar").map { jar -> zipTree(jar.archiveFile) })
    from(configurations.named("jvmRuntimeClasspath").map { classpath -> classpath.map(::zipTree) })
  }

tasks.register<Sync>("assembleRunners") {
  group = "build"
  description = "Collects the JVM, Node.js and native runners under build/runners."
  into(layout.buildDirectory.dir("runners"))
  from(jvmFatJar)
  from(tasks.named("jsProductionExecutableCompileSync")) {
    include("*.js")
    into("js")
  }
  from(
    kotlin.targets
      .named<KotlinNativeTarget>(nativeTargetName)
      .flatMap { target -> target.binaries.getExecutable(NativeBuildType.RELEASE).linkTaskProvider }
      .flatMap { link -> link.outputFile },
  )
}
