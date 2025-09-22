import { Move } from "../types/index.js";

/**
 * Determines the winner of a tic-tac-toe game based on moves
 * @param moves - Array of moves made in the game
 * @returns The playerId of the winner, or null if no winner yet
 */
export const getWinner = (moves: Move[]): string | null => {
  if (moves.length < 5) {
    // Need at least 5 moves for a winner (3 for first player, 2 for second)
    return null;
  }

  // Create a 3x3 board representation
  const board: (string | null)[][] = [
    [null, null, null],
    [null, null, null],
    [null, null, null],
  ];

  // Fill the board with player IDs based on moves
  for (const move of moves) {
    const { r, c } = move.cell;
    // Validate bounds before accessing
    if (r >= 0 && r < 3 && c >= 0 && c < 3) {
      const row = board[r];
      if (row) {
        row[c] = move.playerId;
      }
    }
  }

  // Helper function to safely get board cell value
  const getCell = (row: number, col: number): string | null => {
    if (row >= 0 && row < 3 && col >= 0 && col < 3) {
      const boardRow = board[row];
      if (boardRow) {
        const cell = boardRow[col];
        return cell !== undefined ? cell : null;
      }
    }
    return null;
  };

  // Check rows
  for (let r = 0; r < 3; r++) {
    const cell0 = getCell(r, 0);
    const cell1 = getCell(r, 1);
    const cell2 = getCell(r, 2);
    if (cell0 && cell0 === cell1 && cell1 === cell2) {
      return cell0;
    }
  }

  // Check columns
  for (let c = 0; c < 3; c++) {
    const cell0 = getCell(0, c);
    const cell1 = getCell(1, c);
    const cell2 = getCell(2, c);
    if (cell0 && cell0 === cell1 && cell1 === cell2) {
      return cell0;
    }
  }

  // Check diagonals
  const center = getCell(1, 1);
  const topLeft = getCell(0, 0);
  const bottomRight = getCell(2, 2);
  if (topLeft && topLeft === center && center === bottomRight) {
    return topLeft;
  }

  const topRight = getCell(0, 2);
  const bottomLeft = getCell(2, 0);
  if (topRight && topRight === center && center === bottomLeft) {
    return topRight;
  }

  return null;
};
