package aggbench.scafi2.programs

import it.unibo.scafi.incarnations.BasicAbstractIncarnation
import it.unibo.scafi.time.BasicTimeAbstraction

/** ScaFi 2 incarnation: integer device ids, string sensor names, `Double` distances. */
object ScafiIncarnation extends BasicAbstractIncarnation with BasicTimeAbstraction

/** Sensor names shared by the programs and by the network that feeds them. */
object SensorNames extends ScafiIncarnation.BasicStandardSensorNames {
  val IsSource: String = "is_source"
  val IsTarget: String = "is_target"
  val Payload: String = "payload"
}
