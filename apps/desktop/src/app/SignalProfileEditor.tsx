import { parseBenchProfile, type BenchProfile } from '@ecu-bench/bench-domain';
import { useEffect, useState, type CSSProperties } from 'react';
import { SignalOscillogram } from './SignalOscillogram';

function parseIndices(value: string, units: number): number[] {
  if (!value.trim()) return [];
  const indices = value.split(',').map((part) => Number(part.trim()));
  if (
    indices.some(
      (index) => !Number.isInteger(index) || index < 0 || index >= units,
    ) ||
    new Set(indices).size !== indices.length
  ) {
    throw new Error(`Usa posiciones únicas entre 0 y ${units - 1}`);
  }
  return indices;
}

function parseRanges(value: string, units: number): [number, number][] {
  if (!value.trim()) return [];
  const ranges = value.split(',').map((part) => {
    const match = part.trim().match(/^(\d+)\s*-\s*(\d+)$/);
    if (!match) throw new Error('Usa intervalos como 2-5, 10-12');
    return [Number(match[1]), Number(match[2])] as [number, number];
  });
  if (ranges.some(([start, end]) => start < 0 || start >= end || end > units)) {
    throw new Error(`Cada intervalo debe cumplir 0 ≤ inicio < fin ≤ ${units}`);
  }
  return ranges;
}

function activeFromRanges(value: string, units: number): Set<number> {
  const active = new Set<number>();
  parseRanges(value, units).forEach(([start, end]) => {
    for (let index = start; index < end; index += 1) active.add(index);
  });
  return active;
}

function rangesFromActive(active: Set<number>, units: number): string {
  const ranges: [number, number][] = [];
  let start: number | null = null;
  for (let index = 0; index <= units; index += 1) {
    if (index < units && active.has(index)) {
      if (start === null) start = index;
    } else if (start !== null) {
      ranges.push([start, index]);
      start = null;
    }
  }
  return ranges.map(([from, to]) => `${from}-${to}`).join(', ');
}

export function SignalProfileEditor({
  onSave,
  initialProfile,
}: {
  onSave: (profile: BenchProfile) => void;
  initialProfile?: BenchProfile;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('Señal personalizada');
  const [units, setUnits] = useState('30');
  const [revolutions, setRevolutions] = useState<'1' | '2'>('2');
  const [ckpMode, setCkpMode] = useState<'teeth' | 'ranges'>('teeth');
  const [missing, setMissing] = useState('28,29');
  const [ckpRanges, setCkpRanges] = useState('0-1, 2-3, 4-5');
  const [cmpCount, setCmpCount] = useState<'0' | '1' | '2'>('1');
  const [cmpA, setCmpA] = useState('4-8');
  const [cmpB, setCmpB] = useState('');
  const [previewRpm, setPreviewRpm] = useState(600);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const signal = initialProfile?.signalProfile;
    if (
      !initialProfile?.id.startsWith('custom-') ||
      !signal ||
      !('kind' in signal) ||
      signal.kind !== 'editable-units'
    )
      return;
    const formatRanges = (ranges: [number, number][]) =>
      ranges.map(([start, end]) => `${start}-${end}`).join(', ');
    setEditingId(initialProfile.id);
    setName(initialProfile.displayName);
    setUnits(String(signal.cycleUnits));
    setRevolutions(String(signal.cycleRevolutions) as '1' | '2');
    setCkpMode(signal.ckpHighRanges ? 'ranges' : 'teeth');
    setMissing((signal.ckpInactiveUnitIndices ?? []).join(','));
    setCkpRanges(formatRanges(signal.ckpHighRanges ?? []));
    setCmpCount(String(signal.cmpChannels.length) as '0' | '1' | '2');
    setCmpA(
      formatRanges(
        signal.cmpChannels.find((channel) => channel.id === 'cmp-a')
          ?.highRanges ?? [],
      ),
    );
    setCmpB(
      formatRanges(
        signal.cmpChannels.find((channel) => channel.id === 'cmp-b')
          ?.highRanges ?? [],
      ),
    );
    setMessage('Perfil personalizado cargado para modificar.');
  }, [initialProfile]);

  function reset() {
    setEditingId(null);
    setName('Señal personalizada');
    setUnits('30');
    setRevolutions('2');
    setCkpMode('teeth');
    setMissing('28,29');
    setCkpRanges('0-1, 2-3, 4-5');
    setCmpCount('1');
    setCmpA('4-8');
    setCmpB('');
    setMessage('Formulario listo para una señal nueva.');
  }

  function createProfile(): BenchProfile {
    const cycleUnits = Number(units);
    if (!Number.isInteger(cycleUnits) || cycleUnits < 4 || cycleUnits > 60)
      throw new Error('El ciclo debe tener entre 4 y 60 posiciones');
    const slug =
      name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'sin-nombre';
    const count = Number(cmpCount);
    const cmpChannels = [
      ...(count >= 1
        ? [
            {
              id: 'cmp-a' as const,
              highRanges: parseRanges(cmpA, cycleUnits),
            },
          ]
        : []),
      ...(count >= 2
        ? [
            {
              id: 'cmp-b' as const,
              highRanges: parseRanges(cmpB, cycleUnits),
            },
          ]
        : []),
    ];
    return parseBenchProfile({
      schemaVersion: 1,
      id: editingId ?? `custom-${slug}`,
      displayName: name.trim() || 'Señal personalizada',
      profileKind: 'ckp-cmp',
      intendedUse: 'isolated-bench-only',
      executionPolicy: 'isolated-digital-bench',
      validationStatus: 'synthetic',
      provenance: {
        sourceType: 'synthetic',
        description: 'Patrón creado localmente por el usuario; no medido.',
        evidenceRefs: [],
      },
      requiredCapabilities: {
        ckpGenerator: true,
        cmpGenerator: count > 0,
        cmpChannels: count,
      },
      rpmRange: { minimum: 100, maximum: 1000 },
      signalProfile: {
        kind: 'editable-units',
        cycleUnits,
        cycleRevolutions: Number(revolutions),
        ...(ckpMode === 'teeth'
          ? { ckpInactiveUnitIndices: parseIndices(missing, cycleUnits) }
          : { ckpHighRanges: parseRanges(ckpRanges, cycleUnits) }),
        cmpChannels,
      },
    });
  }

  function save() {
    try {
      const profile = createProfile();
      onSave(profile);
      setMessage(
        'Guardada en la biblioteca local y seleccionada para vista previa.',
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  const cycleUnits = Number(units);
  let previewProfile: BenchProfile | null = null;
  try {
    previewProfile = createProfile();
  } catch {
    previewProfile = null;
  }

  function isActive(channel: 'ckp' | 'cmp-a' | 'cmp-b', index: number) {
    if (!Number.isInteger(cycleUnits) || cycleUnits < 4 || cycleUnits > 60)
      return false;
    try {
      if (channel === 'ckp' && ckpMode === 'teeth')
        return !parseIndices(missing, cycleUnits).includes(index);
      const value =
        channel === 'ckp' ? ckpRanges : channel === 'cmp-a' ? cmpA : cmpB;
      return activeFromRanges(value, cycleUnits).has(index);
    } catch {
      return false;
    }
  }

  function togglePoint(channel: 'ckp' | 'cmp-a' | 'cmp-b', index: number) {
    try {
      if (channel === 'ckp' && ckpMode === 'teeth') {
        const inactive = new Set(parseIndices(missing, cycleUnits));
        if (inactive.has(index)) inactive.delete(index);
        else inactive.add(index);
        setMissing([...inactive].sort((a, b) => a - b).join(','));
      } else {
        const value =
          channel === 'ckp' ? ckpRanges : channel === 'cmp-a' ? cmpA : cmpB;
        const active = activeFromRanges(value, cycleUnits);
        if (active.has(index)) active.delete(index);
        else active.add(index);
        const next = rangesFromActive(active, cycleUnits);
        if (channel === 'ckp') setCkpRanges(next);
        else if (channel === 'cmp-a') setCmpA(next);
        else setCmpB(next);
      }
      setMessage(`Punto ${index} actualizado en ${channel.toUpperCase()}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  }

  const gridUnits =
    Number.isInteger(cycleUnits) && cycleUnits >= 4 && cycleUnits <= 60
      ? cycleUnits
      : 0;
  const gridChannels: { id: 'ckp' | 'cmp-a' | 'cmp-b'; label: string }[] = [
    { id: 'ckp', label: 'CKP' },
    ...(Number(cmpCount) >= 1
      ? ([{ id: 'cmp-a', label: 'CMP A' }] as const)
      : []),
    ...(Number(cmpCount) >= 2
      ? ([{ id: 'cmp-b', label: 'CMP B' }] as const)
      : []),
  ];

  return (
    <section className="profile-editor" aria-labelledby="profile-editor-title">
      <div className="profile-editor-heading">
        <div>
          <span>GENERADOR PERSONALIZADO</span>
          <h2 id="profile-editor-title">Crear CKP y hasta dos CMP</h2>
        </div>
        <strong>0 = inicio del ciclo</strong>
      </div>
      <p>
        Cada punto es una división editable del ciclo. Por ejemplo, 30 puntos
        distribuyen el patrón dentro de 360° o 720°; no representan 30 vueltas
        del motor. Activa varios puntos consecutivos para crear un pulso más
        ancho.
      </p>
      <div className="profile-editor-grid">
        <label>
          Nombre
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label>
          Posiciones por ciclo
          <input
            type="number"
            min="4"
            max="60"
            value={units}
            onChange={(event) => setUnits(event.target.value)}
          />
        </label>
        <label>
          Vueltas por ciclo
          <select
            value={revolutions}
            onChange={(event) =>
              setRevolutions(event.target.value as '1' | '2')
            }
          >
            <option value="1">1 vuelta / 360°</option>
            <option value="2">2 vueltas / 720°</option>
          </select>
        </label>
        <label>
          Forma de CKP
          <select
            value={ckpMode}
            onChange={(event) =>
              setCkpMode(event.target.value as 'teeth' | 'ranges')
            }
          >
            <option value="teeth">Rueda dentada / pulsos</option>
            <option value="ranges">Intervalos alto/bajo</option>
          </select>
        </label>
        <label>
          Cantidad de CMP
          <select
            value={cmpCount}
            onChange={(event) =>
              setCmpCount(event.target.value as '0' | '1' | '2')
            }
          >
            <option value="0">Sin CMP</option>
            <option value="1">1 CMP</option>
            <option value="2">2 CMP</option>
          </select>
        </label>
      </div>
      <div className="signal-grid-editor" aria-label="Editor gráfico de señal">
        <div className="signal-grid-heading">
          <div>
            <strong>Editor gráfico</strong>
            <span>Haz clic en cada punto para cambiar entre LOW y HIGH.</span>
          </div>
          <span>{gridUnits || '—'} puntos por ciclo</span>
        </div>
        {gridUnits > 0 ? (
          <div className="signal-grid-scroll">
            {gridChannels.map((channel) => (
              <div className="signal-grid-row" key={channel.id}>
                <strong>{channel.label}</strong>
                <div
                  className="signal-cell-grid"
                  style={{ '--signal-units': gridUnits } as CSSProperties}
                >
                  {Array.from({ length: gridUnits }, (_, index) => {
                    const active = isActive(channel.id, index);
                    return (
                      <button
                        type="button"
                        key={`${channel.id}-${index}`}
                        className={
                          active ? 'signal-cell active' : 'signal-cell'
                        }
                        aria-label={`${channel.label} punto ${index} ${active ? 'alto' : 'bajo'}`}
                        aria-pressed={active}
                        onClick={() => togglePoint(channel.id, index)}
                      >
                        <span>{index}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p>Introduce entre 4 y 60 posiciones para habilitar la cuadrícula.</p>
        )}
      </div>
      <details className="advanced-editor">
        <summary>Edición numérica avanzada</summary>
        <p>
          En <code>4-8</code>, la salida sube en 4 y baja al comenzar 8.
        </p>
        <div className="profile-editor-grid">
          {ckpMode === 'teeth' ? (
            <label>
              Posiciones CKP ausentes
              <input
                value={missing}
                placeholder="Ej.: 28,29"
                onChange={(event) => setMissing(event.target.value)}
              />
            </label>
          ) : (
            <label>
              CKP alto desde-hasta
              <input
                value={ckpRanges}
                placeholder="Ej.: 0-1, 2-3, 4-5"
                onChange={(event) => setCkpRanges(event.target.value)}
              />
            </label>
          )}
          {Number(cmpCount) >= 1 && (
            <label>
              CMP A alto desde-hasta
              <input
                value={cmpA}
                placeholder="Ej.: 4-8, 20-22"
                onChange={(event) => setCmpA(event.target.value)}
              />
            </label>
          )}
          {Number(cmpCount) >= 2 && (
            <label>
              CMP B alto desde-hasta
              <input
                value={cmpB}
                placeholder="Ej.: 12-16, 28-30"
                onChange={(event) => setCmpB(event.target.value)}
              />
            </label>
          )}
        </div>
      </details>
      <div className="profile-editor-actions">
        <button type="button" onClick={save}>
          {editingId ? 'Actualizar y previsualizar' : 'Guardar y previsualizar'}
        </button>
        <button type="button" onClick={reset}>
          Nueva señal
        </button>
        <span>
          {message ?? 'La señal se guarda únicamente en esta computadora.'}
        </span>
      </div>
      <div className="profile-editor-pinout">
        D8 CKP · D9 CMP A · D10 CMP B · solo banco aislado, sin ECU
      </div>
      {previewProfile && (
        <div className="editor-live-preview">
          <div className="editor-preview-controls">
            <strong>Vista previa en vivo</strong>
            <label>
              RPM
              <input
                type="range"
                min="100"
                max="1000"
                step="10"
                value={previewRpm}
                onChange={(event) => setPreviewRpm(Number(event.target.value))}
              />
              <span>{previewRpm}</span>
            </label>
          </div>
          <SignalOscillogram
            profile={previewProfile}
            rpm={previewRpm}
            running={false}
            animated
          />
        </div>
      )}
    </section>
  );
}
