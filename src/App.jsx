import { useEffect, useMemo, useState } from 'react'
import './App.css'

const SUBGRID_HEIGHT = 2
const SUBGRID_WIDTH = 3

const BASE_SOLUTION = [
  [1, 2, 3, 4, 5, 6],
  [4, 5, 6, 1, 2, 3],
  [2, 3, 4, 5, 6, 1],
  [5, 6, 1, 2, 3, 4],
  [3, 4, 5, 6, 1, 2],
  [6, 1, 2, 3, 4, 5],
]

const BASE_GIVEN_MASK = [
  [true, false, true, false, true, false],
  [false, true, false, true, false, true],
  [true, false, true, false, true, false],
  [false, true, false, true, false, true],
  [true, false, true, false, true, false],
  [false, true, false, true, false, true],
]

const DIFFICULTY_CONFIG = {
  easy: {
    label: 'Easy',
    givens: 18,
    minPerRow: 2,
    minPerColumn: 2,
  },
  medium: {
    label: 'Medium',
    givens: 16,
    minPerRow: 2,
    minPerColumn: 1,
  },
  hard: {
    label: 'Hard',
    givens: 14,
    minPerRow: 1,
    minPerColumn: 1,
  },
}

const DIFFICULTY_OPTIONS = Object.keys(DIFFICULTY_CONFIG)

const shuffle = (array) => {
  const arr = [...array]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }

  return arr
}

const createRandomGivenMask = ({ givens, minPerRow, minPerColumn }, boardSize) => {
  const allPositions = Array.from({ length: boardSize * boardSize }, (_, index) => [
    Math.floor(index / boardSize),
    index % boardSize,
  ])

  for (let attempt = 0; attempt < 250; attempt += 1) {
    const selected = shuffle(allPositions).slice(0, givens)
    const rowCounts = Array(boardSize).fill(0)
    const columnCounts = Array(boardSize).fill(0)

    selected.forEach(([rowIndex, columnIndex]) => {
      rowCounts[rowIndex] += 1
      columnCounts[columnIndex] += 1
    })

    if (
      rowCounts.every((count) => count >= minPerRow) &&
      columnCounts.every((count) => count >= minPerColumn)
    ) {
      const mask = Array.from({ length: boardSize }, () => Array(boardSize).fill(false))
      selected.forEach(([rowIndex, columnIndex]) => {
        mask[rowIndex][columnIndex] = true
      })
      return mask
    }
  }

  return BASE_GIVEN_MASK.map((row) => [...row])
}

const isValidDifficulty = (candidate) => DIFFICULTY_OPTIONS.includes(candidate)

const generateGame = (difficulty = 'easy') => {
  const digitMap = shuffle([1, 2, 3, 4, 5, 6])

  const rowBandOrder = shuffle([0, 1, 2])
  const rowPermutation = rowBandOrder.flatMap((band) => {
    const rowsInBand = shuffle([0, 1])
    return rowsInBand.map((r) => band * SUBGRID_HEIGHT + r)
  })

  const colBandOrder = shuffle([0, 1])
  const colPermutation = colBandOrder.flatMap((band) => {
    const colsInBand = shuffle([0, 1, 2])

    return colsInBand.map((c) => band * SUBGRID_WIDTH + c)
  })

  const newSolution = rowPermutation.map((r) =>
    colPermutation.map((c) => digitMap[BASE_SOLUTION[r][c] - 1]),
  )

  const selectedDifficulty = isValidDifficulty(difficulty) ? difficulty : 'easy'
  const maskTemplate =
    selectedDifficulty === 'easy'
      ? BASE_GIVEN_MASK
      : createRandomGivenMask(DIFFICULTY_CONFIG[selectedDifficulty], BASE_SOLUTION.length)

  const newMask = rowPermutation.map((r) => colPermutation.map((c) => maskTemplate[r][c]))

  const newPuzzle = newSolution.map((row, r) =>
    row.map((val, c) => (newMask[r][c] ? val : '')),
  )

  return { solution: newSolution, puzzle: newPuzzle, difficulty: selectedDifficulty }
}

const boardSize = BASE_SOLUTION.length
const boxColumns = boardSize / SUBGRID_WIDTH
const totalCells = boardSize * boardSize
const allowedDigits = Array.from({ length: boardSize }, (_, index) => String(index + 1))
const SESSION_STORAGE_KEY = 'noradoku-board'
const GAME_STORAGE_KEY = 'noradoku-game'
const COMPLETED_GAMES_STORAGE_KEY = 'noradoku-games-completed'
const DIFFICULTY_STORAGE_KEY = 'noradoku-difficulty'

const subgrids = Array.from({ length: boardSize / SUBGRID_HEIGHT }, (_, boxRow) =>
  Array.from({ length: boxColumns }, (_, boxColumn) => {
    const cells = []

    for (let rowOffset = 0; rowOffset < SUBGRID_HEIGHT; rowOffset += 1) {
      for (let columnOffset = 0; columnOffset < SUBGRID_WIDTH; columnOffset += 1) {
        cells.push([
          boxRow * SUBGRID_HEIGHT + rowOffset,
          boxColumn * SUBGRID_WIDTH + columnOffset,
        ])
      }
    }

    return {
      id: `${boxRow}-${boxColumn}`,
      label: `Box ${boxRow * boxColumns + boxColumn + 1}`,
      cells,
    }
  }),
).flat()

const createBoard = (puzzle) => puzzle.map((row) => row.map((value) => String(value)))

const isValidStoredBoard = (candidateBoard, puzzle) => {
  if (!Array.isArray(candidateBoard) || candidateBoard.length !== boardSize) {
    return false
  }

  return candidateBoard.every((row, rowIndex) => {
    if (!Array.isArray(row) || row.length !== boardSize) {
      return false
    }

    return row.every((value, columnIndex) => {
      if (typeof value !== 'string') {
        return false
      }

      if (puzzle[rowIndex][columnIndex] !== '') {
        return value === String(puzzle[rowIndex][columnIndex])
      }

      return value === '' || allowedDigits.includes(value)
    })
  })
}

const createInitialBoard = (puzzle) => {
  const defaultBoard = createBoard(puzzle)
  const storedBoard = sessionStorage.getItem(SESSION_STORAGE_KEY)

  if (!storedBoard) {
    return defaultBoard
  }

  try {
    const parsedBoard = JSON.parse(storedBoard)
    return isValidStoredBoard(parsedBoard, puzzle) ? parsedBoard : defaultBoard
  } catch {
    return defaultBoard
  }
}

const loadDifficulty = () => {
  try {
    const storedDifficulty = localStorage.getItem(DIFFICULTY_STORAGE_KEY)
    return isValidDifficulty(storedDifficulty) ? storedDifficulty : 'easy'
  } catch {
    return 'easy'
  }
}

const loadOrGenerateGame = (preferredDifficulty) => {
  const selectedDifficulty = isValidDifficulty(preferredDifficulty) ? preferredDifficulty : 'easy'

  try {
    const stored = sessionStorage.getItem(GAME_STORAGE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      const storedDifficulty = isValidDifficulty(parsed?.difficulty)
        ? parsed.difficulty
        : 'easy'

      if (
        parsed &&
        Array.isArray(parsed.puzzle) &&
        Array.isArray(parsed.solution) &&
        parsed.puzzle.length === boardSize &&
        parsed.solution.length === boardSize &&
        storedDifficulty === selectedDifficulty
      ) {
        return {
          ...parsed,
          difficulty: storedDifficulty,
          completed: Boolean(parsed.completed),
        }
      }
    }
  } catch {
    // fall through to generate
  }
  const game = generateGame(selectedDifficulty)
  const nextGame = { ...game, completed: false }
  sessionStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(nextGame))
  return nextGame
}

const loadCompletedGames = () => {
  try {
    const stored = localStorage.getItem(COMPLETED_GAMES_STORAGE_KEY)
    if (!stored) {
      return 0
    }

    const parsed = Number.parseInt(stored, 10)
    return Number.isNaN(parsed) || parsed < 0 ? 0 : parsed
  } catch {
    return 0
  }
}

function App() {
  const [difficulty, setDifficulty] = useState(loadDifficulty)
  const [game, setGame] = useState(() => loadOrGenerateGame(difficulty))
  const { puzzle, solution } = game
  const [board, setBoard] = useState(() => createInitialBoard(puzzle))
  const [completedGames, setCompletedGames] = useState(loadCompletedGames)
  const [showConfetti, setShowConfetti] = useState(false)
  const [focusedCell, setFocusedCell] = useState(null)

  const confettiPieces = useMemo(
    () =>
      Array.from({ length: 36 }, (_, index) => ({
        id: index,
        left: `${(index * 31) % 100}%`,
        delay: `${((index * 17) % 40) / 100}s`,
        duration: `${3 + ((index * 13) % 17) / 10}s`,
        drift: `${20 + ((index * 7) % 25)}px`,
        fallMid: `${28 + ((index * 11) % 28)}vh`,
        fallEnd: `${72 + ((index * 19) % 24)}vh`,
        size: `${6 + (index % 4)}px`,
        color: `var(--confetti-${(index % 6) + 1})`,
      })),
    [],
  )

  useEffect(() => {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(board))
  }, [board])

  useEffect(() => {
    localStorage.setItem(COMPLETED_GAMES_STORAGE_KEY, String(completedGames))
  }, [completedGames])

  useEffect(() => {
    localStorage.setItem(DIFFICULTY_STORAGE_KEY, difficulty)
  }, [difficulty])

  const boxTones = useMemo(() => {
    const tones = new Map()

    subgrids.forEach((subgrid) => {
      const values = subgrid.cells.map(([rowIndex, columnIndex]) => board[rowIndex][columnIndex])

      if (values.some((value) => value === '')) {
        tones.set(subgrid.id, '')

        return
      }

      const isCorrect = subgrid.cells.every(
        ([rowIndex, columnIndex]) =>
          board[rowIndex][columnIndex] === String(solution[rowIndex][columnIndex]),
      )

      tones.set(subgrid.id, isCorrect ? 'box-correct' : 'box-incorrect')
    })

    return tones
  }, [board, solution])

  const completionState = useMemo(() => {
    const rowsFilled = board.map((row) => row.every((value) => value !== ''))

    const columnsFilled = Array.from({ length: boardSize }, (_, columnIndex) =>
      board.every((row) => row[columnIndex] !== ''),
    )

    const boxesFilled = new Map()
    subgrids.forEach((subgrid) => {
      const isFilled = subgrid.cells.every(
        ([rowIndex, columnIndex]) => board[rowIndex][columnIndex] !== '',
      )
      boxesFilled.set(subgrid.id, isFilled)
    })

    return { rowsFilled, columnsFilled, boxesFilled }
  }, [board])

  const solvedCount = useMemo(() => {
    let total = 0

    for (let rowIndex = 0; rowIndex < boardSize; rowIndex += 1) {
      for (let columnIndex = 0; columnIndex < boardSize; columnIndex += 1) {
        if (board[rowIndex][columnIndex] === String(solution[rowIndex][columnIndex])) {
          total += 1
        }
      }
    }

    return total
  }, [board, solution])

  const isSolved = solvedCount === totalCells

  useEffect(() => {
    if (!isSolved || game.completed) {
      return
    }

    setCompletedGames((current) => current + 1)
    setShowConfetti(true)

    const nextGame = { ...game, completed: true }
    setGame(nextGame)
    sessionStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(nextGame))

    const timeoutId = window.setTimeout(() => {
      setShowConfetti(false)
    }, 3800)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [game, isSolved])

  const handleChange = (rowIndex, columnIndex, nextValue) => {
    if (puzzle[rowIndex][columnIndex] !== '') {
      return
    }

    const sanitizedValue = nextValue
      .split('')
      .filter((character) => allowedDigits.includes(character))
      .slice(-1)
      .join('')

    setBoard((currentBoard) =>
      currentBoard.map((row, currentRowIndex) =>
        row.map((value, currentColumnIndex) => {
          if (currentRowIndex === rowIndex && currentColumnIndex === columnIndex) {
            return sanitizedValue
          }

          return value
        }),
      ),
    )
  }

  const handleNumberButtonClick = (digit) => {
    if (!focusedCell) {
      return
    }

    const { rowIndex, columnIndex } = focusedCell
    handleChange(rowIndex, columnIndex, digit)
  }

  const newGame = () => {
    const game = { ...generateGame(difficulty), completed: false }
    sessionStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(game))
    sessionStorage.removeItem(SESSION_STORAGE_KEY)
    setShowConfetti(false)
    setGame(game)
    setBoard(createBoard(game.puzzle))
    setFocusedCell(null)
  }

  const changeDifficulty = (nextDifficulty) => {
    if (!isValidDifficulty(nextDifficulty) || nextDifficulty === difficulty) {
      return
    }

    const nextGame = { ...generateGame(nextDifficulty), completed: false }
    sessionStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(nextGame))
    sessionStorage.removeItem(SESSION_STORAGE_KEY)
    setShowConfetti(false)
    setDifficulty(nextDifficulty)
    setGame(nextGame)
    setBoard(createBoard(nextGame.puzzle))
    setFocusedCell(null)
  }

  const getCellTone = (rowIndex, columnIndex) => {
    const value = board[rowIndex][columnIndex]

    if (value === '') {
      return ''
    }

    const boxRow = Math.floor(rowIndex / SUBGRID_HEIGHT)
    const boxColumn = Math.floor(columnIndex / SUBGRID_WIDTH)
    const boxId = `${boxRow}-${boxColumn}`
    const shouldRevealTone =
      completionState.rowsFilled[rowIndex] ||
      completionState.columnsFilled[columnIndex] ||
      completionState.boxesFilled.get(boxId)

    if (!shouldRevealTone) {
      return ''
    }

    return value === String(solution[rowIndex][columnIndex])
      ? 'cell-correct'
      : 'cell-incorrect'
  }

  const getBoxTone = (rowIndex, columnIndex) => {
    const boxRow = Math.floor(rowIndex / SUBGRID_HEIGHT)
    const boxColumn = Math.floor(columnIndex / SUBGRID_WIDTH)
    const boxId = `${boxRow}-${boxColumn}`

    return boxTones.get(boxId) ?? ''
  }

  return (
      <main className='app-shell'>
          <section className='game-card'>
              {showConfetti && (
                  <div className='confetti-overlay' aria-hidden='true'>
                      {confettiPieces.map((piece) => (
                          <span
                              key={piece.id}
                              className='confetti-piece'
                              style={{
                                  left: piece.left,
                                  animationDelay: piece.delay,
                                  animationDuration: piece.duration,
                                  width: piece.size,
                                  height: piece.size,
                                  '--drift': piece.drift,
                                  '--fall-mid': piece.fallMid,
                                  '--fall-end': piece.fallEnd,
                                  '--confetti-color': piece.color,
                              }}
                          />
                      ))}
                  </div>
              )}

              <p className='eyebrow'>Noradoku</p>
              <div className='title-row'>
                  <h1>a pocket puzzle</h1>
                  <div className='status-pills'>
                      <div className='status-pill'>
                          {solvedCount}/{totalCells} squares
                      </div>
                      <div className='status-pill secondary'>{completedGames} completed</div>
                  </div>
              </div>

              <section className='board-shell' aria-label='Mini Sudoku board'>
                  <div className='board-grid' style={{ '--board-size': boardSize }}>
                      {board.map((row, rowIndex) =>
                          row.map((value, columnIndex) => {
                              const isLocked = puzzle[rowIndex][columnIndex] !== '';
                              const frameClasses = [
                                  'cell-frame',
                                  rowIndex % SUBGRID_HEIGHT === 0 ? 'frame-top' : '',
                                  columnIndex % SUBGRID_WIDTH === 0 ? 'frame-left' : '',
                                  rowIndex === boardSize - 1 ? 'frame-bottom' : '',
                                  columnIndex === boardSize - 1 ? 'frame-right' : '',
                                  getBoxTone(rowIndex, columnIndex),
                              ]
                                  .filter(Boolean)
                                  .join(' ');

                              return (
                                  <label key={`${rowIndex}-${columnIndex}`} className={frameClasses}>
                                      <span className='sr-only'>
                                          Row {rowIndex + 1}, column {columnIndex + 1}
                                      </span>
                                      <input
                                          className={`cell ${isLocked ? 'cell-fixed' : ''} ${getCellTone(
                                              rowIndex,
                                              columnIndex
                                          )}`.trim()}
                                          inputMode='numeric'
                                          pattern='[1-6]*'
                                          maxLength={1}
                                          value={value}
                                          onChange={(event) => handleChange(rowIndex, columnIndex, event.target.value)}
                                          onFocus={() => setFocusedCell({ rowIndex, columnIndex })}
                                          disabled={isLocked}
                                          aria-label={`Row ${rowIndex + 1}, column ${columnIndex + 1}`}
                                          style={{ border: 'none', outline: 'none' }}
                                      />
                                  </label>
                              );
                          })
                      )}
                  </div>
              </section>
                  <section className='number-pad' aria-label='Number buttons'>
                    {allowedDigits.map((digit) => (
                      <button
                        key={digit}
                        type='button'
                        className='number-pad-button'
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => handleNumberButtonClick(digit)}
                      >
                        {digit}
                      </button>
                    ))}
                  </section>

              <section className='difficulty-picker' aria-label='Difficulty'>
                  {DIFFICULTY_OPTIONS.map((option) => (
                      <button
                          key={option}
                          type='button'
                          className={`difficulty-button ${difficulty === option ? 'is-active' : ''}`.trim()}
                          onClick={() => changeDifficulty(option)}
                          aria-pressed={difficulty === option}
                      >
                          {DIFFICULTY_CONFIG[option].label}
                      </button>
                  ))}
              </section>
          </section>
      </main>
  );
}

export default App
