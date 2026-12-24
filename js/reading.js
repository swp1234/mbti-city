// Turns the eight answers into a city, a day there and the letters that nearly changed. No randomness, no storage.
(function () {
  'use strict';

  const AXES = ['EI', 'SN', 'TF', 'JP'];
  const CITY = {
    INTJ: 'tokyo', ENFP: 'barcelona', ISTJ: 'london', INFP: 'paris', ENTP: 'newYork', ISFJ: 'copenhagen', ENTJ: 'singapore', INFJ: 'kyoto',
    ESTP: 'dubai', ISFP: 'florence', ESTJ: 'berlin', INTP: 'reykjavik', ESFP: 'rio', ISTP: 'oslo', ESFJ: 'seoul', ENFJ: 'amsterdam',
  };
  // Question i asks about axis i % 4. Options 0 and 1 belong to the first letter, 2 and 3 to the second; 0 and 2 count double.
  const side = (n) => (n < 2 ? 0 : 1);
  const points = (n) => (n % 2 ? 1 : 2);

  function read(answers) {
    const axes = AXES.map((axis, i) => {
      const total = [0, 0];
      const questions = [i, i + 4];
      questions.forEach((q) => { total[side(answers[q])] += points(answers[q]); });
      // A tie means the two answers disagree: the later question decides, so no letter is favoured.
      const won = total[0] === total[1] ? side(answers[i + 4]) : total[0] > total[1] ? 0 : 1;
      return { axis, questions, total, won, letter: axis[won], gap: Math.abs(total[0] - total[1]), split: total[0] > 0 && total[1] > 0 };
    });
    const type = axes.map((a) => a.letter).join('');

    // The two answers of a letter pair disagree only in a tie or a one-point result, so every split is a near miss.
    const splits = axes.filter((a) => a.split);
    const nearest = splits.find((a) => a.gap === 0) || splits[0] || null;
    const almost = nearest && {
      type: axes.map((a) => (a === nearest ? a.axis[1 - a.won] : a.letter)).join(''),
      tie: nearest.gap === 0,
    };

    // The answer that went the other way: from another pair than the near miss when there is one, the heavier answer first.
    const others = splits.length > 1 ? splits.filter((a) => a !== nearest) : splits;
    const against = others.map((a) => a.questions.find((q) => side(answers[q]) !== a.won))
      .sort((a, b) => points(answers[b]) - points(answers[a]) || a - b)[0];
    const odd = against === undefined ? null : { question: against, key: `${AXES[against % 4]}${side(answers[against % 4])}` };

    const letter = (q) => AXES[q % 4][side(answers[q])];
    return {
      type, axes, almost, odd, splits: splits.length,
      core: letter(0) + letter(4) + letter(3),
      evening: letter(4),
      pack: `${answers[3]}${letter(7)}`,
    };
  }

  window.MBTI_CITY_READING = { AXES, CITY, side, points, read };
})();
