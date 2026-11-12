package aggbench.scafi3

import scala.scalajs.js
import scala.scalajs.js.annotation.JSGlobal

/** Node.js probes; collections need `node --expose-gc`. */
object PlatformProbes extends Probes:
  private val NanosPerMicro = 1000L

  private val gc: Option[js.Function0[Unit]] =
    js.Dynamic.global.gc.asInstanceOf[js.UndefOr[js.Function0[Unit]]].toOption

  override def wallNs(): Long = NodeProcess.hrtime.bigint().toString().toLong

  /** `process.threadCpuUsage` exists since Node.js 23.9. */
  private val measuresThreadCpu =
    js.typeOf(js.Dynamic.global.process.threadCpuUsage) == "function"

  override def cpuNs(): Option[Long] = Option.when(measuresThreadCpu):
    val usage = NodeProcess.threadCpuUsage()
    (usage.user + usage.system).toLong * NanosPerMicro

  override def collectGarbage(): Unit = gc.foreach(collect => collect())

  /** Without a forced collection the used heap would include garbage. */
  override def liveBytes(): Option[Long] =
    gc.map(_ => NodeProcess.memoryUsage().heapUsed.toLong)

  override def allocatedBytes(): Option[Long] = None

  @js.native
  @JSGlobal("process")
  private object NodeProcess extends js.Object:
    val hrtime: HighResolutionTime = js.native
    def threadCpuUsage(): CpuUsage = js.native
    def memoryUsage(): MemoryUsage = js.native

  @js.native
  private trait HighResolutionTime extends js.Object:
    def bigint(): js.BigInt = js.native

  @js.native
  private trait CpuUsage extends js.Object:
    val user: Double = js.native
    val system: Double = js.native

  @js.native
  private trait MemoryUsage extends js.Object:
    val heapUsed: Double = js.native
