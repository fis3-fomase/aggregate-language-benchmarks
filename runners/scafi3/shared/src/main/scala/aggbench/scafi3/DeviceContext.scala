package aggbench.scafi3

import cats.syntax.functor.*
import it.unibo.scafi.context.xc.ExchangeAggregateContext
import it.unibo.scafi.message.{Import, ValueTree}
import it.unibo.scafi.sensors.DistanceSensor

/** ScaFi 3 exchange-calculus context of one device round, exposing the benchmark sensors. */
final class DeviceContext(
    id: Int,
    inbox: Import[Int],
    previousSelfMessages: ValueTree,
    val sensors: Sensors,
) extends ExchangeAggregateContext[Int](id, inbox, previousSelfMessages),
      DistanceSensor[Double]:
  override def senseDistance: SharedData[Double] = device.map(sensors.distances)
