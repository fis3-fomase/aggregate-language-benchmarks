import com.github.jengelman.gradle.plugins.shadow.tasks.ShadowJar
import com.github.jengelman.gradle.plugins.shadow.transformers.PropertiesFileTransformer
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

buildscript {
  dependencyLocking {
    lockAllConfigurations()
  }
}

plugins {
  application
  alias(libs.plugins.kotlin.jvm)
  alias(libs.plugins.kotlin.serialization)
  alias(libs.plugins.ktlint)
  alias(libs.plugins.shadow)
}

dependencyLocking {
  lockAllConfigurations()
}

val mainPackage = "aggbench.protelis"
val specDirectory = layout.projectDirectory.dir("../../spec")

application {
  mainClass = "$mainPackage.MainKt"
}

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
    jvmTarget = JvmTarget.JVM_21
  }
  sourceSets.test {
    kotlin.srcDir(generateSpecLocation)
  }
}

dependencies {
  implementation(libs.clikt)
  implementation(libs.kotlinx.serialization.json)
  implementation(libs.protelis)
  runtimeOnly(libs.slf4j.nop)
  testImplementation(kotlin("test"))
}

tasks.test {
  useJUnitPlatform()
}

ktlint {
  version = libs.versions.ktlint.asProvider()
  filter {
    exclude { element -> element.file.startsWith(layout.buildDirectory.get().asFile) }
  }
}

tasks.named<ShadowJar>("shadowJar") {
  archiveFileName = "protelis-jvm.jar"
  duplicatesStrategy = DuplicatesStrategy.INCLUDE
  isZip64 = true
  mergeServiceFiles()
  transform(PropertiesFileTransformer::class.java) {
    paths = listOf("plugin.properties")
    mergeStrategy = PropertiesFileTransformer.MergeStrategy.Append
  }
  exclude(
    "module-info.class",
    "META-INF/versions/*/module-info.class",
    "META-INF/*.SF",
    "META-INF/*.DSA",
    "META-INF/*.RSA",
    "META-INF/LICENSE*",
    "META-INF/NOTICE*",
    "about.*",
    "modeling32.png",
    ".api_description",
    ".options",
  )
}

tasks.register<Sync>("assembleRunners") {
  group = "build"
  description = "Collects the JVM runner under build/runners."
  into(layout.buildDirectory.dir("runners"))
  from(tasks.named("shadowJar"))
}
