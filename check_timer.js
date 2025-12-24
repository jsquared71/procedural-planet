import fs from 'fs';

const startTime = parseInt(fs.readFileSync('start_time.txt', 'utf8').trim());
const now = Math.floor(Date.now() / 1000);
const elapsedSeconds = now - startTime;
const elapsedMinutes = Math.floor(elapsedSeconds / 60);

console.log(`Elapsed: ${elapsedMinutes} minutes (${elapsedSeconds} seconds)`);

if (elapsedMinutes >= 60) {
  console.log('60 MINUTES ELAPSED – YOU MAY STOP');
} else {
  console.log('CONTINUE WORKING');
  console.log(`Remaining: ${60 - elapsedMinutes} minutes`);
}
