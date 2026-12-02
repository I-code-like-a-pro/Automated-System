// The courses ("Learn") area. matchLearn(hash) returns the page for a course route, or null if the route belongs elsewhere.
import Catalog from './Catalog.jsx';
import Course from './Course.jsx';
import Lesson from './Lesson.jsx';
import Quiz from './Quiz.jsx';
import Certificate from './Certificate.jsx';

export { LearnCertificate } from './Certificate.jsx';

export function matchLearn(hash) {
  let m;
  if (hash === '#/learn') return <Catalog key="learn" />;
  if ((m = /^#\/course\/(crs_[a-f0-9]{10})$/.exec(hash))) return <Course key={'course:' + m[1]} id={m[1]} />;
  if ((m = /^#\/lesson\/(crs_[a-f0-9]{10})\/(l\d+-\d+)$/.exec(hash))) return <Lesson key={'lesson:' + m[1] + ':' + m[2]} cid={m[1]} lid={m[2]} />;
  if ((m = /^#\/quiz\/(crs_[a-f0-9]{10})\/(m\d+|final)$/.exec(hash))) return <Quiz key={'quiz:' + m[1] + ':' + m[2]} cid={m[1]} mid={m[2]} />;
  if ((m = /^#\/certificate\/(cert_[a-f0-9]+)$/.exec(hash))) return <Certificate key={'certificate:' + m[1]} id={m[1]} />;
  return null;
}
