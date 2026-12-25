#!/usr/bin/env node
/**
 * Pre-renders Natural Earth 1:50m land, country borders and a graticule into
 * base Mercator pixels (512px world at zoom 0) so the Live Radar Map opens
 * instantly instead of simplifying 700KB of TopoJSON on the main thread.
 *
 * Usage: node scripts/build-radar-geo.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoGraticule10, geoMercator, geoPath } from 'd3-geo';
import { merge, mesh } from 'topojson-client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'node_modules/world-atlas/countries-50m.json');
const target = path.join(root, 'src/data/radarGeo.generated.json');

const WORLD_SIZE = 512;
const BASE_SCALE = WORLD_SIZE / (2 * Math.PI);

const topology = JSON.parse(fs.readFileSync(source, 'utf8'));
const collection = topology.objects.countries;

const projection = geoMercator().scale(BASE_SCALE).translate([0, 0]);
const pathBuilder = geoPath(projection);
pathBuilder.digits(2);

const land = merge(topology, collection.geometries);
const borders = mesh(topology, collection, (a, b) => a !== b);
const graticule = geoGraticule10();

const output = {
  worldSize: WORLD_SIZE,
  baseScale: Number(BASE_SCALE.toFixed(6)),
  land: pathBuilder(land),
  borders: pathBuilder(borders),
  graticule: pathBuilder(graticule),
};

fs.writeFileSync(target, JSON.stringify(output));
const kb = (Buffer.byteLength(JSON.stringify(output)) / 1024).toFixed(0);
console.log(`Radar geometry written to ${path.relative(root, target)} (${kb} KB)`);
