// PouchDB has no transactions: two sales saved at the same moment collide on the
// order counter and the stock document. Run requests that change these one at a time.
const QUEUED = /^\/(transactions|stock|refunds|distributors\/pay|admin\/register)(\/|$)/i;
const MAX_HOLD_MS = 30000;

let tail = Promise.resolve();

const writeQueue = (req, res, next) => {
  if (req.method === "GET" || !QUEUED.test(req.path)) return next();

  tail = tail.then(
    () =>
      new Promise((done) => {
        const timer = setTimeout(done, MAX_HOLD_MS);
        res.once("close", () => {
          clearTimeout(timer);
          done();
        });
        if (res.destroyed) {
          clearTimeout(timer);
          return done();
        }
        next();
      })
  );
};

module.exports = { writeQueue };
