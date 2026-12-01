import {createApp,verifyAdmin} from './app.mjs';
import {withState} from './storage.mjs';
export default createApp({withState,verifyAdmin});
export const config={path:'/api/*'};
