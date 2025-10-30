function checkAnswer(
  studentEnglishAns,
  studentVietnameseAns,
  keyEnglish,
  keyVietnamese
) {
  return (
    studentEnglishAns === keyEnglish && studentVietnameseAns === keyVietnamese
  );
}

function removeVietnameseAccents(str) {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

function removeSentencePunctuation(str) {
  // Remove common sentence punctuation characters while preserving spaces and letters
  return str.replace(/[.,!?;:\"'""''()\[\]{}…—–-]/g, "");
}

function cleanUpSpaces(str) {
  // Replace multiple consecutive spaces with single space and trim
  return str.replace(/\s+/g, " ").trim();
}

function extractAnswersFromSingleTable(tableBody) {
  const rows = tableBody.querySelectorAll("tr.MuiTableRow-root");
  const questions = [];

  // Process questions in groups of 3 rows each (question row, answer row, score row)
  for (let i = 0; i < rows.length; i += 3) {
    const questionRow = rows[i];
    const answerRow = rows[i + 1];
    const scoreRow = rows[i + 2];

    if (!questionRow || !answerRow) continue;

    // Extract student answers from the question row
    const studentInputs = questionRow.querySelectorAll('input[type="text"]');
    const studentEnglishAns = cleanUpSpaces(
      removeSentencePunctuation(
        removeVietnameseAccents(
          studentInputs[0]?.value?.trim().toLowerCase() || ""
        )
      )
    );
    const studentVietnameseAns = cleanUpSpaces(
      removeSentencePunctuation(
        removeVietnameseAccents(
          studentInputs[1]?.value?.trim().toLowerCase() || ""
        )
      )
    );

    // Extract answer keys from the answer row
    // Newer layout puts values in span.jss113; older layout used span.jss112
    let valueSpans = answerRow.querySelectorAll("span.jss113");
    if (valueSpans.length < 2) {
      valueSpans = answerRow.querySelectorAll("span.jss112");
    }
    const keyEnglish = cleanUpSpaces(
      removeSentencePunctuation(
        removeVietnameseAccents(
          valueSpans[0]?.textContent?.trim().toLowerCase() || ""
        )
      )
    );
    const keyVietnamese = cleanUpSpaces(
      removeSentencePunctuation(
        removeVietnameseAccents(
          valueSpans[1]?.textContent?.trim().toLowerCase() || ""
        )
      )
    );

    questions.push({
      questionNumber: Math.floor(i / 3) + 1,
      studentEnglishAns,
      studentVietnameseAns,
      keyEnglish,
      keyVietnamese,
      questionRow,
      answerRow,
      scoreRow,
    });
  }

  return questions;
}

function extractAnswersFromMultipleTables() {
  // Find all individual question tables
  const questionTables = document.querySelectorAll(
    "table.MuiTable-root.css-1eh55ae"
  );

  if (questionTables.length === 0) {
    console.error("No question tables found");
    return [];
  }

  const allQuestions = [];

  questionTables.forEach((table, tableIndex) => {
    const tableBody = table.querySelector("tbody.MuiTableBody-root");
    if (!tableBody) return;

    const questions = extractAnswersFromSingleTable(tableBody);

    // Update question numbers to be global across all tables
    questions.forEach((question) => {
      question.questionNumber = allQuestions.length + 1;
      allQuestions.push(question);
    });
  });

  return allQuestions;
}

function extractAnswersFromSingleTableLayout() {
  // Find the main table body containing all questions (original layout)
  const tableBody = document.querySelector("tbody.MuiTableBody-root");

  if (!tableBody) {
    console.error("No main table body found");
    return [];
  }

  return extractAnswersFromSingleTable(tableBody);
}

function detectLayoutAndExtractAnswers() {
  // Try to detect which layout we're dealing with
  const individualTables = document.querySelectorAll(
    "table.MuiTable-root.css-1eh55ae"
  );
  const mainTableBody = document.querySelector("tbody.MuiTableBody-root");

  console.log(`Found ${individualTables.length} individual tables`);
  console.log(`Found main table body: ${!!mainTableBody}`);

  // If we have multiple individual tables, use the new layout
  if (individualTables.length > 1) {
    console.log("Using multiple tables layout");
    return extractAnswersFromMultipleTables();
  }
  // If we have a main table body, use the original layout
  else if (mainTableBody) {
    console.log("Using single table layout");
    return extractAnswersFromSingleTableLayout();
  }
  // Fallback: try both approaches
  else {
    console.log("Trying both layouts...");
    const multipleTableQuestions = extractAnswersFromMultipleTables();
    if (multipleTableQuestions.length > 0) {
      return multipleTableQuestions;
    }

    const singleTableQuestions = extractAnswersFromSingleTableLayout();
    if (singleTableQuestions.length > 0) {
      return singleTableQuestions;
    }

    console.error("No questions found with either layout");
    return [];
  }
}

function processQuestions() {
  console.log("Starting to process questions...");

  const questions = detectLayoutAndExtractAnswers();
  console.log(`Found ${questions.length} questions`);

  if (questions.length === 0) {
    console.log("No questions found");
    return;
  }

  let correctCount = 0;
  let totalCount = questions.length;
  const processedCheckboxes = new Set();
  const processedRows = [];

  questions.forEach((question, index) => {
    const vietnameseMatch =
      question.studentVietnameseAns === question.keyVietnamese;
    const hasEmptyAnswer = !question.studentVietnameseAns;

    console.log(`Question ${question.questionNumber}:`, {
      studentVI: `${question.studentVietnameseAns}`,
      keyVI: `${question.keyVietnamese}`,
      vietnameseMatch,
      hasEmptyAnswer,
    });
    console.log(
      `Compare -> VI: "${question.studentVietnameseAns}" === "${question.keyVietnamese}" = ${vietnameseMatch}`
    );

    // Find the checkbox for this question
    const checkbox = question.questionRow.querySelector(
      'input[type="checkbox"]'
    );
    if (checkbox) processedCheckboxes.add(checkbox);
    processedRows.push(question.questionRow);

    // Always check checkbox for vocab part; highlight wrong ones
    if (checkbox && !checkbox.checked) {
      checkbox.click();
    }
    if (vietnameseMatch) {
      correctCount++;
      question.questionRow.style.backgroundColor = "";
    } else {
      question.questionRow.style.backgroundColor = "rgba(255, 0, 0, 0.4)";
    }
  });

  console.log(`Results: ${correctCount}/${totalCount} correct answers`);

  // Speed-up: auto-check all remaining checkboxes below the processed section
  try {
    const lastBottom = processedRows.reduce((max, row) => {
      const rect = row.getBoundingClientRect();
      const bottom = rect.bottom + window.scrollY;
      return Math.max(max, bottom);
    }, 0);

    const allCheckboxes = Array.from(
      document.querySelectorAll('input[type="checkbox"]')
    );

    let autoCheckedCount = 0;
    allCheckboxes.forEach((cb) => {
      const rect = cb.getBoundingClientRect();
      const top = rect.top + window.scrollY;
      const isBelow = top > lastBottom;
      if (isBelow && !processedCheckboxes.has(cb) && !cb.checked) {
        cb.click();
        autoCheckedCount++;
      }
    });
    console.log(
      `Auto-checked ${autoCheckedCount} remaining checkboxes (below processed section)`
    );
  } catch (e) {
    console.warn("Auto-check remaining checkboxes failed:", e);
  }
}

// Run the processing
processQuestions();
