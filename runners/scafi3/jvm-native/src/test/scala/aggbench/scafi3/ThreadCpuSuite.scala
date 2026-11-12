package aggbench.scafi3

class ThreadCpuSuite extends munit.FunSuite:
  private val BusyNs = 300_000_000L

  private def spin(): Unit =
    val deadline = System.nanoTime() + BusyNs
    while System.nanoTime() < deadline do ()

  test("cpu time counts only the thread running the rounds"):
    val before = PlatformProbes.cpuNs().getOrElse(fail("cpu time unavailable"))
    val busy = Thread(() => spin())
    busy.start()
    busy.join()
    val charged = PlatformProbes.cpuNs().getOrElse(fail("cpu time unavailable")) - before
    assert(charged < BusyNs / 3, s"$charged ns charged while another thread was busy")
