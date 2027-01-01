var MedianFinder = function () {
    this.minQ = new Heap((a, b) => a - b);
    this.maxQ = new Heap((a, b) => b - a);
};

/**
 * @param {number} num
 * @return {void}
 */
MedianFinder.prototype.addNum = function (num) {
    this.maxQ.enqueue(num);
    this.minQ.enqueue(this.maxQ.dequeue());
    if (this.minQ.size() - this.maxQ.size() > 1) {
        this.maxQ.enqueue(this.minQ.dequeue());
    }
};

/**
 * @return {number}
 */
MedianFinder.prototype.findMedian = function () {
    if (this.minQ.size() === this.maxQ.size()) {
        return (this.minQ.front() + this.maxQ.front()) / 2;
    }
    return this.minQ.front();
};

/**
 * Your MedianFinder object will be instantiated and called as such:
 * var obj = new MedianFinder()
 * obj.addNum(num)
 * var param_2 = obj.findMedian()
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
