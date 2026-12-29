import type { BenchProfile } from '@ecu-bench/bench-domain';

function unique<T>(values: T[]): T[] {
  return [...new Set(values)];
}

export function ProfileLibrarySelector({
  profiles,
  selectedProfile,
  disabled,
  onSelect,
}: {
  profiles: readonly BenchProfile[];
  selectedProfile: BenchProfile;
  disabled: boolean;
  onSelect: (profileId: string) => void;
}) {
  const vehicleProfiles = profiles.filter((profile) => profile.vehicle);
  const laboratoryProfiles = profiles.filter((profile) => !profile.vehicle);
  const vehicle = selectedProfile.vehicle;
  const library = vehicle ? 'vehicles' : 'laboratory';

  function selectFirst(predicate: (profile: BenchProfile) => boolean) {
    const match = profiles.find(predicate);
    if (match) onSelect(match.id);
  }

  const matchingPatterns = vehicle
    ? vehicleProfiles.filter(
        (profile) =>
          profile.vehicle?.make === vehicle.make &&
          profile.vehicle.model === vehicle.model &&
          profile.vehicle.year === vehicle.year,
      )
    : laboratoryProfiles;

  return (
    <div className="profile-library">
      <label htmlFor="library-kind">Biblioteca</label>
      <select
        id="library-kind"
        value={library}
        disabled={disabled}
        onChange={(event) => {
          const next = event.target.value;
          selectFirst((profile) =>
            next === 'vehicles' ? Boolean(profile.vehicle) : !profile.vehicle,
          );
        }}
      >
        <option value="vehicles">Vehículos</option>
        <option value="laboratory">Patrones de laboratorio</option>
      </select>

      {vehicle && (
        <div className="vehicle-filters">
          <label htmlFor="vehicle-year">Año</label>
          <select
            id="vehicle-year"
            value={vehicle.year}
            disabled={disabled}
            onChange={(event) =>
              selectFirst(
                (profile) =>
                  profile.vehicle?.year === Number(event.target.value),
              )
            }
          >
            {unique(vehicleProfiles.map((profile) => profile.vehicle!.year))
              .sort((a, b) => a - b)
              .map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
          </select>

          <label htmlFor="vehicle-make">Marca</label>
          <select
            id="vehicle-make"
            value={vehicle.make}
            disabled={disabled}
            onChange={(event) =>
              selectFirst(
                (profile) => profile.vehicle?.make === event.target.value,
              )
            }
          >
            {unique(vehicleProfiles.map((profile) => profile.vehicle!.make))
              .sort()
              .map((make) => (
                <option key={make} value={make}>
                  {make}
                </option>
              ))}
          </select>

          <label htmlFor="vehicle-model">Modelo / serie</label>
          <select
            id="vehicle-model"
            value={vehicle.model}
            disabled={disabled}
            onChange={(event) =>
              selectFirst(
                (profile) => profile.vehicle?.model === event.target.value,
              )
            }
          >
            {unique(vehicleProfiles.map((profile) => profile.vehicle!.model))
              .sort()
              .map((model) => (
                <option key={model} value={model}>
                  {model}
                </option>
              ))}
          </select>
        </div>
      )}

      <label htmlFor="profile-select">Patrón</label>
      <select
        id="profile-select"
        value={selectedProfile.id}
        disabled={disabled}
        onChange={(event) => onSelect(event.target.value)}
      >
        {matchingPatterns.map((profile) => (
          <option key={profile.id} value={profile.id}>
            {profile.displayName}
          </option>
        ))}
      </select>

      {vehicle && (
        <div className="vehicle-profile-status">
          <strong>
            {vehicle.year} {vehicle.make} {vehicle.model}
          </strong>
          <span>
            Motor: {vehicle.engine ?? 'por confirmar'} · ECU:{' '}
            {vehicle.ecu ?? 'por confirmar'}
          </span>
          <small>
            Identificación informada por el usuario · patrón experimental
          </small>
        </div>
      )}
    </div>
  );
}
