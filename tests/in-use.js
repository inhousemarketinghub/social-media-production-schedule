/* What js/app.js gives the other files about active and inactive projects, for the stand-ins of the tests: the real rules, on whatever the stand-in holds. */
const SR = require('../js/schedule-rules.js');
module.exports = ctx => { const set = () => (ctx.state && ctx.state.settings) || {}, liveOf = l => SR.inUse(l, set()); return Object.assign(ctx, { brandsNow: () => SR.activeBrands(set()), liveOf, liveTasks: () => liveOf(ctx.allTasks()), asleep: id => (set().brands || []).some(b => b.id === id && b.off) }); };
