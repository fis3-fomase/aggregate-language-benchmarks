package aggbench.scafi2.platform

class PeakRssSuite extends munit.FunSuite {
  private val status = "Name:\tjava\nVmPeak:\t  30000 kB\nVmHWM:\t   12345 kB\nVmRSS:\t 1 kB\n"

  test("the peak resident set is the VmHWM line of a status file") {
    assertEquals(PeakRss.parse(status), Some(12345L))
  }

  test("the peak resident set is unknown without a VmHWM line") {
    assertEquals(PeakRss.parse("Name:\tjava\n"), None)
  }

  test("the peak resident set of this process is read from proc") {
    assert(PeakRss.read().exists(_ > 0))
  }
}
