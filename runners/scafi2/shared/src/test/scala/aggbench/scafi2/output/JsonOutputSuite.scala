package aggbench.scafi2.output

import aggbench.scafi2.modes.{
  CommReport,
  MemoryReport,
  NodeMessage,
  Report,
  TimingReport,
  TimingSample,
  VerifyReport
}

class JsonOutputSuite extends munit.FunSuite {
  private def assertRendersAs(report: Report, expected: String): Unit = {
    val rendered = JsonOutput.render(report)
    assert(!rendered.contains('\n'), s"output must be a single line: $rendered")
    assertEquals(ujson.read(rendered), ujson.read(expected))
  }

  test("verify results encode non-finite values as null") {
    assertRendersAs(
      VerifyReport(Vector(0.0, 1.5, Double.PositiveInfinity, Double.NaN)),
      """{"mode": "verify", "results": [0.0, 1.5, null, null]}"""
    )
  }

  test("timing reports integer nanoseconds and a missing cpu time as null") {
    assertRendersAs(
      TimingReport(
        coldRoundNanos = 81234L,
        samples = Seq(TimingSample(1203345L, Some(1201110L)), TimingSample(1100000L, None)),
        checksum = 4312.5
      ),
      """{"mode": "timing", "cold_round_ns": 81234,
        | "samples": [{"wall_ns": 1203345, "cpu_ns": 1201110}, {"wall_ns": 1100000, "cpu_ns": null}],
        | "checksum": 4312.5}""".stripMargin
    )
  }

  test("memory reports unavailable probes as null") {
    assertRendersAs(
      MemoryReport(retainedBytes = Some(-128L), allocatedBytes = None, peakRssKib = Some(4096L)),
      """{"mode": "memory", "retained_bytes": -128, "allocated_bytes": null, "peak_rss_kib": 4096}"""
    )
  }

  test("comm describes the message of every node") {
    assertRendersAs(
      CommReport(
        wireFormat = "scafi2-export-binary",
        nodes = Seq(
          NodeMessage(entries = 3, maxDepth = 2, bytesTo = Seq(57, 57), broadcastable = true),
          NodeMessage(entries = 1, maxDepth = 0, bytesTo = Seq.empty, broadcastable = true)
        )
      ),
      """{"mode": "comm", "wire_format": "scafi2-export-binary", "nodes": [
        | {"entries": 3, "max_depth": 2, "bytes_to": [57, 57], "broadcastable": true},
        | {"entries": 1, "max_depth": 0, "bytes_to": [], "broadcastable": true}]}""".stripMargin
    )
  }
}
