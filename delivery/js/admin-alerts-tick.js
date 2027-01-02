/* Keeps time for the Admin alerts: a worker is not slowed down the way a hidden tab is. */
setInterval(function () { postMessage(1); }, parseInt((location.search.match(/ms=(\d+)/) || [0, 15000])[1], 10));
