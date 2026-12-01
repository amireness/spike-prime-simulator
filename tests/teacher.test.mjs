import assert from 'node:assert/strict';
import test from 'node:test';
import { experiments } from '../src/experiments.ts';
import { myExperiments } from '../src/my-blocks-lesson.ts';
import { lessonFiveAnswers, lessonSixAnswers } from '../src/teacher.ts';

test('every experiment has a separate model prediction, observation, and reflection', () => {
  for (const [lesson, guides, answers] of [
    [5, experiments, lessonFiveAnswers],
    [6, myExperiments, lessonSixAnswers],
  ]) {
    assert.equal(answers.length, guides.length);
    for (const [activity, group] of guides.entries()) {
      assert.equal(answers[activity].length, group.length);
      for (const [index, guide] of group.entries()) {
        const label = `Lesson ${lesson}: ${guide.title}`;
        const { prediction, observation, reflection } = answers[activity][index];
        assert.ok(prediction.trim() && observation.trim() && reflection.trim(), label);
        assert.equal(new Set([prediction, observation, reflection]).size, 3, label);
      }
    }
  }
});
