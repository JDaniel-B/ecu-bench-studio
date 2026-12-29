import type { CSSProperties } from 'react';

/** Educational phase markers only; there is no injector or ignition capture. */
export function FourCylinderPreview({
  rpm,
  animated,
}: {
  rpm: number;
  animated: boolean;
}) {
  // A generic four-stroke cycle spans two crank revolutions.
  const durationSeconds = (120 / rpm) * 6;

  return (
    <section
      className="cylinder-preview"
      aria-label="Modelo visual de cuatro cilindros"
    >
      <div className="cylinder-preview-heading">
        <span>REFERENCIA VISUAL / 4 CILINDROS</span>
        <strong>SIMULACIÓN ILUSTRATIVA</strong>
      </div>
      <p>
        Cuatro marcadores espaciados durante un ciclo teórico de 720°. No
        indican orden de encendido, inyección, bobinas ni actividad medida de la
        ECU.
      </p>
      <div className="cylinder-grid">
        {[1, 2, 3, 4].map((cylinder, index) => (
          <div className="cylinder-card" key={cylinder}>
            <span>CILINDRO {cylinder}</span>
            <i
              className={
                animated ? 'cylinder-marker animated' : 'cylinder-marker'
              }
              style={
                {
                  '--phase-duration': `${durationSeconds}s`,
                  '--phase-delay': `${(-durationSeconds * index) / 4}s`,
                } as CSSProperties
              }
              aria-hidden="true"
            />
            <small>Fase ilustrativa {index * 180}°</small>
          </div>
        ))}
      </div>
      <div className="cylinder-preview-footer">
        {rpm} RPM de referencia · ciclo teórico {(120_000 / rpm).toFixed(0)} ms
        · animación visual a 1/6 de velocidad
      </div>
    </section>
  );
}
