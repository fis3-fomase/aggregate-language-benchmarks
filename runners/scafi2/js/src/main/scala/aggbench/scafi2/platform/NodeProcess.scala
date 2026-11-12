package aggbench.scafi2.platform

import scala.scalajs.js
import scala.scalajs.js.annotation.JSGlobal

@js.native
@JSGlobal("process")
private[platform] object NodeProcess extends js.Object {
  val argv: js.Array[String] = js.native
  var exitCode: js.UndefOr[Int] = js.native
  val hrtime: HighResolutionTime = js.native
  def threadCpuUsage(): CpuUsage = js.native
  def memoryUsage(): MemoryUsage = js.native
}

@js.native
private[platform] trait HighResolutionTime extends js.Object {
  def bigint(): js.BigInt = js.native
}

@js.native
private[platform] trait CpuUsage extends js.Object {
  val user: Double = js.native
  val system: Double = js.native
}

@js.native
private[platform] trait MemoryUsage extends js.Object {
  val heapUsed: Double = js.native
}
