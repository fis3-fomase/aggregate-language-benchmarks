package aggbench.scafi3

class ReportSuite extends munit.FunSuite:
  private def rendered(report: Report): ujson.Value =
    val line = report.toJson
    assert(!line.contains('\n'), "the report must fit on one line")
    ujson.read(line)

  test("verify reports the results, non-finite ones as null"):
    assertEquals(
      rendered(Report.Verify(Seq(Some(0.0), Some(1.3), None))),
      ujson.Obj("mode" -> "verify", "results" -> ujson.Arr(0.0, 1.3, ujson.Null)),
    )

  test("timing reports the cold round, the samples and the checksum"):
    val report = Report.Timing(
      coldRoundNs = 81234L,
      samples =
        Seq(Report.Sample(wallNs = 1203345L, cpuNs = Some(1201110L)), Report.Sample(7L, None)),
      checksum = 4312.5,
    )
    assertEquals(
      rendered(report),
      ujson.Obj(
        "mode" -> "timing",
        "cold_round_ns" -> 81234,
        "samples" -> ujson.Arr(
          ujson.Obj("wall_ns" -> 1203345, "cpu_ns" -> 1201110),
          ujson.Obj("wall_ns" -> 7, "cpu_ns" -> ujson.Null),
        ),
        "checksum" -> 4312.5,
      ),
    )

  test("memory reports retained and allocated bytes, null when unmeasurable"):
    assertEquals(
      rendered(Report.Memory(Some(-12L), allocatedBytes = None, peakRssKib = Some(4096L))),
      ujson.Obj(
        "mode" -> "memory",
        "retained_bytes" -> -12,
        "allocated_bytes" -> ujson.Null,
        "peak_rss_kib" -> 4096,
      ),
    )

  test("comm reports the wire format and the messages of every node"):
    val node =
      Report.NodeMessages(entries = 3, maxDepth = 2, bytesTo = Seq(57, 58), broadcastable = false)
    assertEquals(
      rendered(Report.Comm(wireFormat = "scafi3-borer-cbor", nodes = Seq(node))),
      ujson.Obj(
        "mode" -> "comm",
        "wire_format" -> "scafi3-borer-cbor",
        "nodes" -> ujson.Arr(
          ujson.Obj(
            "entries" -> 3,
            "max_depth" -> 2,
            "bytes_to" -> ujson.Arr(57, 58),
            "broadcastable" -> false,
          )
        ),
      ),
    )
