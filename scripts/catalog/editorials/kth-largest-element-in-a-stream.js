/**
 * @param {number} k
 * @param {number[]} nums
 */
var KthLargest = function (k, nums) {
    this.k = k;
    this.minQ = new Heap((a, b) => a - b);
    for (const x of nums) {
        this.add(x);
    }
};

/**
 * @param {number} val
 * @return {number}
 */
KthLargest.prototype.add = function (val) {
    this.minQ.enqueue(val);
    if (this.minQ.size() > this.k) {
        this.minQ.dequeue();
    }
    return this.minQ.front();
};

/**
 * Your KthLargest object will be instantiated and called as such:
 * var obj = new KthLargest(k, nums)
 * var param_1 = obj.add(val)
 */

class Heap {
    constructor(compare) {
        this.compare = compare;
        this.items = [];
    }
    size() {
        return this.items.length;
    }
    front() {
        return this.items[0];
    }
    enqueue(item) {
        const a = this.items;
        let i = a.push(item) - 1;
        while (i > 0) {
            const parent = (i - 1) >> 1;
            if (this.compare(a[parent], a[i]) <= 0) break;
            [a[parent], a[i]] = [a[i], a[parent]];
            i = parent;
        }
    }
    dequeue() {
        const a = this.items;
        const top = a[0];
        const last = a.pop();
        if (a.length) {
            a[0] = last;
            for (let i = 0; ; ) {
                let child = 2 * i + 1;
                if (child + 1 < a.length && this.compare(a[child + 1], a[child]) < 0) child++;
                if (child >= a.length || this.compare(a[i], a[child]) <= 0) break;
                [a[i], a[child]] = [a[child], a[i]];
                i = child;
            }
        }
        return top;
    }
}
