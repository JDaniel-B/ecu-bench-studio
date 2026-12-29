import {
  simulateSignalCycle,
  type BenchProfile,
  type SimulatedSignalSlot,
} from '@ecu-bench/bench-domain';
import type { CSSProperties } from 'react';

const LEFT = 54;
const RIGHT = 856;
const TOP = 32;
const BOTTOM = 222;
const CKP_HIGH = 68;
const CKP_LOW = 115;
const CMP_HIGH = 151;
const CMP_LOW = 198;
const CMP2_HIGH = 234;
const CMP2_LOW = 281;

function tracePath(
  slots: SimulatedSignalSlot[],
  channel: 'ckp' | 'cmp' | 'cmp2',
  high: number,
  low: number,
): string {
  const width = (RIGHT - LEFT) / slots.length;
  let path = `M ${LEFT} ${low}`;
  slots.forEach((slot, index) => {
    const x = LEFT + index * width;
    const first =
      channel === 'ckp'
        ? slot.ckpActive
        : channel === 'cmp'
          ? slot.cmpActive
          : slot.cmp2Active;
    const second =
      channel === 'ckp'
        ? slot.ckpSecondHalfActive
        : channel === 'cmp'
          ? slot.cmpActive
          : slot.cmp2Active;
    path += ` L ${x} ${first ? high : low}`;
    path += ` L ${x + width / 2} ${first ? high : low}`;
    path += ` L ${x + width / 2} ${second ? high : low}`;
    path += ` L ${x + width} ${second ? high : low}`;
  });
  return `${path} L ${RIGHT} ${low}`;
}

export function SignalOscillogram({
  profile,
  rpm,
  running,
  pending = false,
  animated = false,
  onToggleAnimation,
}: {
  profile: BenchProfile;
  rpm: number;
  running: boolean;
  pending?: boolean;
  animated?: boolean;
  onToggleAnimation?: () => void;
}) {
  const slots = simulateSignalCycle(profile, rpm);
  const step = (RIGHT - LEFT) / slots.length;
  const timed = 'kind' in profile.signalProfile;
  const revolutions =
    'kind' in profile.signalProfile
      ? profile.signalProfile.cycleRevolutions
      : profile.signalProfile.cmp.cycleRevolutions;
  const cycleMilliseconds = (60_000 * revolutions) / rpm;
  // Slower than the electrical signal so the cursor can be followed by eye.
  const animationSeconds = (cycleMilliseconds / 1_000) * 6;
  const hasMissingUnits =
    !('kind' in profile.signalProfile) ||
    profile.signalProfile.kind === 'editable-units' ||
    profile.signalProfile.ckp.mode === 'pulse-except';
  const hasCmp2 =
    'kind' in profile.signalProfile &&
    profile.signalProfile.kind === 'editable-units' &&
    profile.signalProfile.cmpChannels.some((channel) => channel.id === 'cmp-b');
  const graphBottom = hasCmp2 ? CMP2_LOW + 23 : BOTTOM;
  const svgHeight = hasCmp2 ? 344 : 264;
  const tickY = hasCmp2 ? 327 : 247;
  const ckpSource =
    profile.id === 'g4js-sketch-example' || profile.id === 'aveo-sketch-example'
      ? 'D6 origen → D8 Uno'
      : 'D8 Uno';
  const cmpSource =
    profile.id === 'g4js-sketch-example' ? 'D5 origen → D9 Uno' : 'D9 Uno';

  return (
    <section
      className="scope"
      aria-label="Oscilograma ideal calculado de CKP y CMP"
      style={{ '--sweep-duration': `${animationSeconds}s` } as CSSProperties}
    >
      <div className="scope-toolbar">
        <span className="scope-title">SIGNALLAB / OSCILOGRAMA</span>
        <span className="scope-computed">
          VISTA CALCULADA · SIN CAPTURA FÍSICA
        </span>
        {pending && (
          <span className="scope-pending">RPM/PERFIL EN VISTA PREVIA</span>
        )}
        {onToggleAnimation && (
          <button
            type="button"
            className="scope-animation-button"
            onClick={onToggleAnimation}
            aria-pressed={animated}
          >
            {animated ? 'Pausar animación' : 'Animar referencia'}
          </button>
        )}
      </div>
      <svg
        viewBox={`0 0 900 ${svgHeight}`}
        role="img"
        aria-label={`Señales ideales CKP y CMP para ${rpm} RPM durante ${revolutions} vuelta${revolutions === 1 ? '' : 's'}; no son mediciones físicas`}
      >
        <rect
          x="0"
          y="0"
          width="900"
          height={svgHeight}
          rx="10"
          className="scope-screen"
        />
        {Array.from({ length: slots.length + 1 }, (_, index) =>
          index % (slots.length > 30 ? 5 : 1) === 0 ||
          index === slots.length ? (
            <line
              key={`grid-${index}`}
              x1={LEFT + index * step}
              x2={LEFT + index * step}
              y1={TOP}
              y2={graphBottom}
              className={
                index === 0 ||
                index === slots.length ||
                (revolutions === 2 && index === slots.length / 2)
                  ? 'scope-grid-major'
                  : 'scope-grid'
              }
            />
          ) : null,
        )}
        {[
          TOP,
          CKP_LOW,
          CMP_LOW,
          ...(hasCmp2 ? [CMP2_LOW, graphBottom] : [BOTTOM]),
        ].map((y) => (
          <line
            key={`horizontal-${y}`}
            x1={LEFT}
            x2={RIGHT}
            y1={y}
            y2={y}
            className="scope-grid"
          />
        ))}
        {hasMissingUnits &&
          slots.map((slot, index) =>
            !slot.ckpActive ? (
              <rect
                key={`missing-${index}`}
                x={LEFT + index * step}
                y={TOP}
                width={step}
                height={graphBottom - TOP}
                className="scope-missing"
              />
            ) : null,
          )}
        <text x="12" y={CKP_HIGH + 5} className="scope-label scope-ckp-label">
          CKP
        </text>
        <text x="12" y={CMP_HIGH + 5} className="scope-label scope-cmp-label">
          CMP
        </text>
        {hasCmp2 && (
          <text
            x="12"
            y={CMP2_HIGH + 5}
            className="scope-label scope-cmp2-label"
          >
            CMP B
          </text>
        )}
        <path
          d={tracePath(slots, 'ckp', CKP_HIGH, CKP_LOW)}
          className="scope-trace scope-ckp"
        />
        {hasCmp2 && (
          <path
            d={tracePath(slots, 'cmp2', CMP2_HIGH, CMP2_LOW)}
            className="scope-trace scope-cmp2"
          />
        )}
        <path
          d={tracePath(slots, 'cmp', CMP_HIGH, CMP_LOW)}
          className="scope-trace scope-cmp"
        />
        {animated && (
          <g className="scope-sweep" aria-hidden="true">
            <rect
              x={LEFT}
              y={TOP}
              width="16"
              height={graphBottom - TOP}
              className="scope-sweep-glow"
            />
            <line
              x1={LEFT}
              x2={LEFT}
              y1={TOP}
              y2={graphBottom}
              className="scope-sweep-line"
            />
          </g>
        )}
        {[0, 0.25, 0.5, 0.75, 1].map((part) => (
          <text
            key={`tick-${part}`}
            x={LEFT + part * (RIGHT - LEFT)}
            y={tickY}
            textAnchor={part === 0 ? 'start' : part === 1 ? 'end' : 'middle'}
            className="scope-tick"
          >
            {(part * cycleMilliseconds).toFixed(
              part * cycleMilliseconds < 10 ? 1 : 0,
            )}{' '}
            ms
          </text>
        ))}
      </svg>
      <div className="scope-legend">
        <span>
          <i className="legend-ckp" /> CH1 CKP · {ckpSource}
        </span>
        {hasCmp2 && (
          <span>
            <i className="legend-cmp2" /> CH3 CMP B · D10 Uno
          </span>
        )}
        <span>
          <i className="legend-cmp" /> CH2 CMP · {cmpSource}
          {profile.requiredCapabilities.cmpGenerator ? '' : ' (sin actividad)'}
        </span>
        <span>
          {rpm} RPM {timed ? 'equivalentes' : 'solicitadas'} · {revolutions}{' '}
          vuelta{revolutions === 1 ? '' : 's'} ·{' '}
          {running && !pending ? 'generación solicitada' : 'referencia ideal'}
        </span>
      </div>
      {animated && (
        <p className="scope-animation-note">
          Barrido ilustrativo a 1/6 de la velocidad calculada para poder
          seguirlo visualmente. No representa una lectura en tiempo real.
        </p>
      )}
    </section>
  );
}
