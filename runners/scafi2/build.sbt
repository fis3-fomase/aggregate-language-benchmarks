import org.scalajs.jsenv.nodejs.NodeJSEnv
import org.scalajs.linker.interface.ModuleKind
import sbtcrossproject.CrossPlugin.autoImport.{crossProject, CrossType}

val scala2Version = "2.13.18"
val scala3Version = "3.10.1"
val scafiVersion = "1.8.0"
val upickleVersion = "4.4.3"
val mainargsVersion = "0.7.8"
val munitVersion = "1.3.6"

val conformanceDir = settingKey[File]("Directory holding the shared conformance fixtures")

ThisBuild / scalaVersion := scala3Version
ThisBuild / crossScalaVersions := Seq(scala2Version, scala3Version)
ThisBuild / conformanceDir := (ThisBuild / baseDirectory).value / ".." / ".." / "spec" / "conformance"

lazy val scalaMajorVersion = Def.setting(scalaBinaryVersion.value.takeWhile(_ != '.'))

lazy val lintOptions = Def.setting {
  val common = Seq("-deprecation", "-feature", "-unchecked", "-Werror")
  CrossVersion.partialVersion(scalaVersion.value) match {
    case Some((2, _)) => common ++ Seq("-Xlint:_", "-Wunused:_", "-Xsource:3")
    case _            => common ++ Seq("-Wunused:all")
  }
}

lazy val generateConformancePaths = Def.task {
  val file = (Test / sourceManaged).value / "aggbench" / "scafi2" / "ConformancePaths.scala"
  val directory = conformanceDir.value.getCanonicalPath
  IO.write(
    file,
    s"""package aggbench.scafi2
       |
       |object ConformancePaths {
       |  val directory: String = "$directory"
       |}
       |""".stripMargin
  )
  Seq(file)
}

lazy val scafi2 = crossProject(JVMPlatform, JSPlatform)
  .crossType(CrossType.Full)
  .in(file("."))
  .settings(
    name := "scafi2-runner",
    scalacOptions ++= lintOptions.value,
    libraryDependencies ++= Seq(
      "it.unibo.scafi" %%% "scafi-core" % scafiVersion,
      "com.lihaoyi" %%% "upickle" % upickleVersion,
      "com.lihaoyi" %%% "mainargs" % mainargsVersion,
      "org.scalameta" %%% "munit" % munitVersion % Test
    ),
    Test / sourceGenerators += generateConformancePaths.taskValue
  )
  .jvmSettings(
    Compile / mainClass := Some("aggbench.scafi2.Main"),
    assembly / assemblyOutputPath :=
      (ThisBuild / baseDirectory).value / "target" / "artifacts" /
        s"scafi2-jvm-scala${scalaMajorVersion.value}.jar"
  )
  .jsSettings(
    scalaJSUseMainModuleInitializer := true,
    scalaJSLinkerConfig ~= (_.withModuleKind(ModuleKind.CommonJSModule)),
    Compile / fullLinkJS / scalaJSLinkerOutputDirectory :=
      (ThisBuild / baseDirectory).value / "target" / "artifacts" /
        s"scafi2-js-scala${scalaMajorVersion.value}",
    jsEnv := new NodeJSEnv(NodeJSEnv.Config().withArgs(List("--expose-gc")))
  )
