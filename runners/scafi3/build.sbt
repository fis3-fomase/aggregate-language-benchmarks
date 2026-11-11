import scala.scalanative.build.{GC, LTO, Mode}

import org.scalajs.jsenv.nodejs.NodeJSEnv
import org.scalajs.linker.interface.{ModuleKind, OutputPatterns}
import sbtcrossproject.CrossPlugin.autoImport.{crossProject, CrossType}

val Scala3Version = "3.10.1"
val ScafiVersion = "3.3.0"
val BorerVersion = "1.19.0"
val UpickleVersion = "4.4.3"
val MainargsVersion = "0.7.8"
val MunitVersion = "1.3.6"

ThisBuild / scalaVersion := Scala3Version

val MainClass = "aggbench.scafi3.Main"

lazy val stageArtifacts =
  taskKey[File](
    "Builds the JVM, JS and Native artifacts and copies them under their published names"
  )

lazy val conformanceFilesSource = Def.task {
  val conformance = (ThisBuild / baseDirectory).value / ".." / ".." / "spec" / "conformance"
  val source = (Test / sourceManaged).value / "aggbench" / "scafi3" / "ConformanceFiles.scala"
  IO.write(
    source,
    s"""|package aggbench.scafi3
        |
        |object ConformanceFiles:
        |  val directory: String = "${conformance.getCanonicalPath}"
        |""".stripMargin,
  )
  Seq(source)
}

lazy val root = project
  .in(file("."))
  .aggregate(runner.jvm, runner.js, runner.native)
  .settings(
    publish / skip := true,
    stageArtifacts := {
      val directory = target.value / "artifacts"
      val artifacts = Seq(
        (runner.jvm / assembly).value -> "scafi3-jvm.jar",
        (runner.js / Compile / fullLinkJSOutput).value / "main.mjs" -> "scafi3-js.mjs",
        (runner.native / Compile / nativeLink).value -> "scafi3-native",
      )
      artifacts.foreach { case (artifact, name) =>
        IO.copyFile(artifact, directory / name, CopyOptions().withPreserveExecutable(true))
      }
      directory
    },
  )

lazy val runner = crossProject(JVMPlatform, JSPlatform, NativePlatform)
  .crossType(CrossType.Full)
  .in(file("."))
  .settings(
    name := "scafi3-runner",
    libraryDependencies ++= Seq(
      "it.unibo.scafi" %%% "scafi3-core" % ScafiVersion,
      "it.unibo.scafi" %%% "scafi3-distributed" % ScafiVersion,
      "io.bullet" %%% "borer-core" % BorerVersion,
      "com.lihaoyi" %%% "upickle" % UpickleVersion,
      "com.lihaoyi" %%% "mainargs" % MainargsVersion,
      "org.scalameta" %%% "munit" % MunitVersion % Test,
    ),
    scalacOptions ++= Seq(
      "-deprecation",
      "-feature",
      "-unchecked",
      "-Werror",
      "-Wunused:all",
      "-Wvalue-discard",
      "-Wnonunit-statement",
      // ScaFi 3 is compiled with safer exceptions, which marks its whole API as experimental.
      "-experimental",
    ),
    Compile / mainClass := Some(MainClass),
    Test / sourceGenerators += conformanceFilesSource.taskValue,
  )
  .jvmSettings(
    assembly / mainClass := Some(MainClass)
  )
  .jsSettings(
    scalaJSUseMainModuleInitializer := true,
    scalaJSLinkerConfig ~= {
      _.withModuleKind(ModuleKind.ESModule)
        .withOutputPatterns(OutputPatterns.fromJSFile("%s.mjs"))
    },
    Test / jsEnv := new NodeJSEnv(NodeJSEnv.Config().withArgs(List("--expose-gc"))),
  )
  .nativeSettings(
    nativeConfig ~= { config =>
      config
        .withMode(Mode.releaseFast)
        .withLTO(LTO.thin)
        .withGC(GC.immix)
        .withLinkingOptions(config.linkingOptions :+ "-fuse-ld=lld")
    },
    Test / nativeConfig ~= { _.withMode(Mode.debug).withLTO(LTO.none) },
  )
