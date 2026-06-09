'use strict';

var Counters = require('../models/counters.js');
var UrlEntries = require('../models/urlEntries.js');
var dns = require('dns');

var MAX_URL_LENGTH = 2048;

function getCountAndIncrease (req, res, callback) {
  Counters
    .findOneAndUpdate({}, {$inc:{'count': 1}}, {upsert: true, new: false, setDefaultsOnInsert: true}, function(err, data) {
      if (err) return res.status(500).json({"error": "Server error"});
      // When upsert creates a new doc, data is null — start count at 1
      callback(data ? data.count : 1);
    });
}

// Search for '://', store protocol and hostname+path
var protocolRegExp = /^https?:\/\/(.*)/i;

// Search for patterns like xxxx.xxxx.xxxx etc.
var hostnameRegExp = /^([a-z0-9\-_]+\.)+[a-z0-9\-_]+/i;

exports.addUrl = function (req, res) {

  var url = req.body.url;

  if (!url || typeof url !== 'string') {
    return res.json({"error": "invalid URL"});
  }

  if (url.length > MAX_URL_LENGTH) {
    return res.json({"error": "URL exceeds maximum length of " + MAX_URL_LENGTH + " characters"});
  }

  // "www.example.com/test/" and "www.example.com/test" are the same URL
  if ( url.match(/\/$/i))
    url = url.slice(0,-1);

  var protocolMatch = url.match(protocolRegExp);
  if (!protocolMatch) {
    return res.json({"error": "invalid URL"});
  }

  // remove temporarily the protocol, for dns lookup
  var hostAndQuery = protocolMatch[1];

  // Here we have a URL w/out protocol
  // DNS lookup: validate hostname
  var hostnameMatch = hostAndQuery.match(hostnameRegExp);
  if (hostnameMatch) {
    // the URL has a valid www.whaterver.com[/something-optional] format
    dns.lookup(hostnameMatch[0], function(err) {
      if(err) {
        // no DNS match, invalid Hostname, the URL won't be stored
        res.json({"error": "invalid Hostname"});
      } else {
        // URL is OK, check if it's already stored
        UrlEntries
          .findOne({"url": url}, function(err, storedUrl) {
            if (err) return res.status(500).json({"error": "Server error"});
            if (storedUrl) {
              // URL is already in the DB, return the matched one
              res.json({"original_url": url, "short_url": storedUrl.index});
            } else {
              // Increase Counter and store the new URL
              getCountAndIncrease(req, res, function(cnt) {
                var newUrlEntry = new UrlEntries({
                  'url': url,
                  'index': cnt
                });
                newUrlEntry
                  .save(function(err) {
                    if (err) return res.status(500).json({"error": "Server error"});
                    res.json({"original_url": url, "short_url": cnt});
                  });
              });
            }
          });
      }
    });
  } else {
    // the URL has not a www.whatever.com format
    res.json({"error": "invalid URL"});
  }
};

exports.processShortUrl = function (req, res) {
  var shurl = req.params.shurl;
  if (!parseInt(shurl,10)) {
    // The short URL identifier is not a number
    res.json({"error":"Wrong Format"});
    return;
  }
  UrlEntries
    .findOne({"index": shurl}, function (err, data) {
      if (err) return res.status(500).json({"error": "Server error"});
      if (data){
        // redirect to the stored page
        res.redirect(data.url);
      } else {
        res.json({"error":"No short url found for given input"});
      }
    });
};
