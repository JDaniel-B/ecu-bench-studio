import { parseBenchProfile } from '@ecu-bench/bench-domain';
import syntheticJson from '../profiles/synthetic-ckp-cmp.json';
import aveoJson from '../profiles/aveo-sketch-example.json';
import g4jsJson from '../profiles/g4js-sketch-example.json';
import infinitiReferenceJson from '../profiles/infiniti-fx35-pbib3459e-reference.json';

export const syntheticCkpCmpProfile = parseBenchProfile(syntheticJson);
export const aveoSketchProfile = parseBenchProfile(aveoJson);
export const g4jsSketchProfile = parseBenchProfile(g4jsJson);
export const infinitiFx35ReferenceProfile = parseBenchProfile(
  infinitiReferenceJson,
);

export const availableProfiles = [
  syntheticCkpCmpProfile,
  aveoSketchProfile,
  g4jsSketchProfile,
  infinitiFx35ReferenceProfile,
] as const;
