package aggbench.scafi2.platform

import scala.scalajs.js

/** Node.js probes: V8 exposes no allocation counter, so allocated bytes are unavailable. */
object PlatformProbes extends Probes {
  private val NanosPerMicro = 1000L

  override def wallNanos(): Long = java.lang.Long.parseLong(NodeProcess.hrtime.bigint().toString())

  override def cpuNanos(): Option[Long] = {
    val usage = NodeProcess.cpuUsage()
    Some((usage.user + usage.system).toLong * NanosPerMicro)
  }

  override def collectGarbage(): Unit = {
    val collect = js.Dynamic.global.globalThis.gc // a bare `gc` reference throws when missing
    if (js.typeOf(collect) != "function")
      throw new IllegalStateException("garbage collector not exposed: run node with --expose-gc")
    collect.asInstanceOf[js.Function0[Unit]]()
  }

  override def liveBytes(): Option[Long] = Some(NodeProcess.memoryUsage().heapUsed.toLong)

  override def allocatedBytes(): Option[Long] = None
}
