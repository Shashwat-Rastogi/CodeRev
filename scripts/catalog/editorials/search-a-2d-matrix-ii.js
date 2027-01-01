/**
 * @param {number[][]} matrix
 * @param {number} target
 * @return {boolean}
 */
var searchMatrix = function (matrix, target) {
    const n = matrix[0].length;
    for (const row of matrix) {
        let [l, r] = [0, n];
        while (l < r) {
            const mid = (l + r) >> 1;
            if (row[mid] >= target) {
                r = mid;
            } else {
                l = mid + 1;
            }
        }
        const j = l;
        if (j < n && row[j] == target) {
            return true;
        }
    }
    return false;
};
