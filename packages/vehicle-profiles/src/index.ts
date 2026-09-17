import { parseBenchProfile } from '@ecu-bench/bench-domain';
import syntheticJson from '../profiles/synthetic-ckp-cmp.json';

export const syntheticCkpCmpProfile = parseBenchProfile(syntheticJson);
