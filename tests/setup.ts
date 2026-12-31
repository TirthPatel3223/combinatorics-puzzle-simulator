/** Runs before every test file. */
import { modelsFrom } from '../src/render/modelStore';
import { readyModel } from './ready';

modelsFrom(readyModel);
