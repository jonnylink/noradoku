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

const shuffle = (array) => {
  const arr = [...array]
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

const generateGame = () => {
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

  const newMask = rowPermutation.map((r) =>
    colPermutation.map((c) => BASE_GIVEN_MASK[r][c]),
  )

  const newPuzzle = newSolution.map((row, r) =>
    row.map((val, c) => (newMask[r][c] ? val : '')),
  )

  return { solution: newSolution, puzzle: newPuzzle }
}

const boardSize = BASE_SOLUTION.length
const boxColumns = boardSize / SUBGRID_WIDTH
const totalCells = boardSize * boardSize
const allowedDigits = Array.from({ length: boardSize }, (_, index) => String(index + 1))
const SESSION_STORAGE_KEY = 'noradoku-board'
const GAME_STORAGE_KEY = 'noradoku-game'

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

const loadOrGenerateGame = () => {
  try {
    const stored = sessionStorage.getItem(GAME_STORAGE_KEY)
    if (stored) {
      const parsed = JSON.parse(stored)
      if (
        parsed &&
        Array.isArray(parsed.puzzle) &&
        Array.isArray(parsed.solution) &&
        parsed.puzzle.length === boardSize &&
        parsed.solution.length === boardSize
      ) {
        return parsed
      }
    }
  } catch {
    // fall through to generate
  }
  const game = generateGame()
  sessionStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(game))
  return game
}

function App() {
  const [game, setGame] = useState(loadOrGenerateGame)
  const { puzzle, solution } = game
  const [board, setBoard] = useState(() => createInitialBoard(puzzle))

  useEffect(() => {
    sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(board))
  }, [board])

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
  }, [board])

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
  }, [board])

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

  const newGame = () => {
    const game = generateGame()
    sessionStorage.setItem(GAME_STORAGE_KEY, JSON.stringify(game))
    sessionStorage.removeItem(SESSION_STORAGE_KEY)
    setGame(game)
    setBoard(createBoard(game.puzzle))
  }

  const getCellTone = (rowIndex, columnIndex) => {
    if (puzzle[rowIndex][columnIndex] !== '') {
      return 'cell-fixed'
    }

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
    <main className="app-shell">
      <section className="game-card">
        <p className="eyebrow">Mini Sudoku</p>
        <div className="title-row">
          <h1>6x6 pocket puzzle</h1>
          <div className="status-pill">{solvedCount}/{totalCells} right</div>
        </div>

        <section className="board-shell" aria-label="Mini Sudoku board">
          <div className="board-grid" style={{ '--board-size': boardSize }}>
            {board.map((row, rowIndex) =>
              row.map((value, columnIndex) => {
                const isLocked = puzzle[rowIndex][columnIndex] !== ''
                const frameClasses = [
                  'cell-frame',
                  rowIndex % SUBGRID_HEIGHT === 0 ? 'frame-top' : '',
                  columnIndex % SUBGRID_WIDTH === 0 ? 'frame-left' : '',
                  rowIndex === boardSize - 1 ? 'frame-bottom' : '',
                  columnIndex === boardSize - 1 ? 'frame-right' : '',
                  getBoxTone(rowIndex, columnIndex),
                ]
                  .filter(Boolean)
                  .join(' ')

                return (
                    <label key={`${rowIndex}-${columnIndex}`} className={frameClasses}>
                        <span className='sr-only'>
                            Row {rowIndex + 1}, column {columnIndex + 1}
                        </span>
                        <input
                            className={`cell ${getCellTone(rowIndex, columnIndex)}`.trim()}
                            inputMode='numeric'
                            pattern='[1-6]*'
                            maxLength={1}
                            value={value}
                            onChange={(event) => handleChange(rowIndex, columnIndex, event.target.value)}
                            readOnly={isLocked}
                            aria-label={`Row ${rowIndex + 1}, column ${columnIndex + 1}`}
                            style={{ border: 'none', outline: 'none' }}
                        />
                    </label>
                );
              }),
            )}
          </div>
        </section>

        <p className="help-text">
          Enter one digit per square using{' '}
          {allowedDigits.join(', ')}.
        </p>

        <div className="actions">
          <button type="button" className="action-button" onClick={newGame}>
            New game
          </button>
        </div>
      </section>
    </main>
  )
}

export default App
