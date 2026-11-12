package aggbench.scafi3

import scala.collection.mutable

class RunnerSuite extends munit.FunSuite:
  private val topology = s"${ConformanceFiles.directory}/topologies/kreg_n16_k4_s7.json"

  final private case class Outcome(exitCode: Int, stdout: Seq[String], stderr: Seq[String])

  private def runner(args: String*): Outcome =
    val (stdout, stderr) = (mutable.Buffer.empty[String], mutable.Buffer.empty[String])
    val exitCode = Runner.run(args, PlatformProbes, stdout += _, stderr += _)
    Outcome(exitCode, stdout.toSeq, stderr.toSeq)

  private def gradient(mode: String, extra: String*): Outcome = runner(
    Seq("--topology", topology, "--benchmark", "gradient", "--params", "{}")
      ++ Seq("--warmup-rounds", "3", "--measure-rounds", "5", "--repetitions", "3")
      ++ Seq("--mode", mode) ++ extra*
  )

  private def printedObject(outcome: Outcome): ujson.Value =
    assertEquals(outcome.exitCode, 0, outcome.stderr.mkString("\n"))
    assertEquals(outcome.stdout.size, 1)
    ujson.read(outcome.stdout.head)

  for (mode, keys) <- Seq(
      "verify" -> Set("mode", "results"),
      "timing" -> Set("mode", "cold_round_ns", "samples", "checksum"),
      "memory" -> Set("mode", "retained_bytes", "allocated_bytes", "peak_rss_kib"),
      "comm" -> Set("mode", "wire_format", "nodes"),
    )
  do
    test(s"$mode prints one json object with the contract keys"):
      val printed = printedObject(gradient(mode))
      assertEquals(printed.obj.keySet.toSet, keys)
      assertEquals(printed("mode").str, mode)

  test("verify runs the measured rounds"):
    val results = printedObject(gradient("verify"))("results").arr
    assertEquals(results.size, 16)
    assertEquals(results.head.num, 0.0)

  test("timing takes one sample per repetition"):
    assertEquals(printedObject(gradient("timing"))("samples").arr.size, 3)

  test("comm describes every node"):
    val nodes = printedObject(gradient("comm"))("nodes").arr
    assertEquals(nodes.size, 16)
    assert(nodes.forall(_.obj.contains("broadcastable")))

  test("usage errors exit with 2 and print nothing on stdout"):
    val outcome = gradient("verify", "--target-id", "scafi3/jvm")
    assertEquals((outcome.exitCode, outcome.stdout), (2, Seq.empty))
    assert(outcome.stderr.nonEmpty)

  test("other failures exit with 1"):
    val outcome = runner(
      "--topology",
      "missing.json",
      "--benchmark",
      "noop",
      "--warmup-rounds",
      "0",
      "--measure-rounds",
      "1",
      "--repetitions",
      "1",
      "--mode",
      "verify",
    )
    assertEquals((outcome.exitCode, outcome.stdout), (1, Seq.empty))
    assert(outcome.stderr.nonEmpty)
