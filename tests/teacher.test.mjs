import assert from 'node:assert/strict';
import test from 'node:test';
import { experiments } from '../src/experiments.ts';
import { myExperiments } from '../src/my-blocks-lesson.ts';
import { lessonFiveAnswers, lessonSixAnswers, lessonFiveRunBehaviors, lessonSixRunBehaviors } from '../src/teacher.ts';

test('every experiment has a separate model prediction, observation, and reflection', () => {
  for (const [lesson, guides, answers, behaviors] of [
    [5, experiments, lessonFiveAnswers, lessonFiveRunBehaviors],
    [6, myExperiments, lessonSixAnswers, lessonSixRunBehaviors],
  ]) {
    assert.equal(answers.length, guides.length);
    assert.equal(behaviors.length, guides.length);
    for (const [activity, group] of guides.entries()) {
      assert.equal(answers[activity].length, group.length);
      assert.equal(behaviors[activity].length, group.length);
      for (const [index, guide] of group.entries()) {
        const label = `Lesson ${lesson}: ${guide.title}`;
        const { prediction, observation, reflection } = answers[activity][index];
        const responses = [prediction, behaviors[activity][index], observation, reflection];
        assert.ok(responses.every(response => response.trim()), label);
        assert.equal(new Set(responses).size, 4, label);
      }
    }
  }
});
