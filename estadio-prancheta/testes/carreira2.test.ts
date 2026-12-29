import { it } from 'vitest';
import { cincoTemporadas } from './carreira';

it('cinco temporadas sem erros: terceira divisão de outro país', () => cincoTemporadas(202, 1065, true));
