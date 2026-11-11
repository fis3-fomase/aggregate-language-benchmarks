package aggbench.scafi2.programs

import aggbench.scafi2.programs.ScafiIncarnation._

/** A ScaFi 2 aggregate program whose round result is one `Double` per device. */
abstract class BenchmarkProgram
    extends AggregateProgram
    with StandardSensors
    with BasicStandardSensorNames {
  override def main(): Double
}
