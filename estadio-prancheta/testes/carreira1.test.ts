import { it } from 'vitest';
import { cincoTemporadas } from './carreira';

it('cinco temporadas sem erros: LOD 1 completo na primeira divisão', () => cincoTemporadas(101, 5, false));
