const { doTranslation } = require('./services/translateService');

async function test() {
  const text = `Understanding the Code: The code wants to solve the "Two Sum" problem, where it finds two elements in the nums array that add up to the target value.

Issue Identification: The error occurs at line 8: \`if (seen.has(need))\`. The issue is a missing colon (:) at the end of the statement.

Step-by-Step Tracing: When the code reaches the \`if\` line, Python expects a colon (:) to indicate the start of a block. Without the colon, Python raises a \`SyntaxError\`.

Correction: Here is the corrected code:
\`\`\`python
def main():
    nums = [2, 7, 11, 15]
    target = 9
    seen = {}
    for i, value in enumerate(nums):
        need = target - value
        if need in seen:
            return [seen[need], i]
        seen[value] = i
    return []
print(main())
\`\`\`
Why This Works: The colon (:) is necessary to indicate the start of the \`if\` block. By adding the colon, the code is now syntactically correct, and the statement can be executed properly.`;

  try {
    const result = await doTranslation(text, 'auto', 'ta');
    console.log("TRANSLATED RESULT:\\n", result);
  } catch (err) {
    console.error(err);
  }
}
test();
