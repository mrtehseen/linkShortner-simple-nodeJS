'use strict';

var express = require('express');
var mongo = require('mongodb');
var mongoose = require('mongoose');

var cors = require('cors');
var parseBody = require('body-parser');
var app = express();

var urlHandler = require('./controllers/urlHandler.js');

// Basic Configuration
var port = process.env.PORT || 3000;

/** MongoDB connection — set MONGODB_URI in your environment **/
var mongoUri = process.env.MONGODB_URI;
if (!mongoUri) {
  console.error('Error: MONGODB_URI environment variable is not set.');
  process.exit(1);
}
mongoose.connect(mongoUri);

app.use(cors());

/** this project needs to parse POST bodies **/
app.use(parseBody.urlencoded({'extended': false}));

app.use('/public', express.static(process.cwd() + '/public'));

app.get('/', function(req, res){
  res.sendFile(process.cwd() + '/views/index.html');
});

// your first API endpoint...
app.get("/api/hello", function (req, res) {
  res.json({greeting: 'hello API'});
});

// Link Shortening End Point
app.post('/api/shorturl/new', urlHandler.addUrl);

app.get('/api/shorturl/:shurl', urlHandler.processShortUrl);

app.listen(port, function () {
  console.log('Node.js listening on port ' + port);
});
