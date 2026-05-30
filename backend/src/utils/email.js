// Compat shim — keeps `require('../utils/email')` working in old call sites.
// New code should require `services/email` directly to use sendTemplate/devInbox.
module.exports = require('../services/email');
