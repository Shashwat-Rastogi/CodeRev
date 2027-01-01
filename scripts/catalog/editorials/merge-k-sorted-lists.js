/**
 * Definition for singly-linked list.
 * function ListNode(val, next) {
 *     this.val = (val===undefined ? 0 : val)
 *     this.next = (next===undefined ? null : next)
 * }
 */
/**
 * @param {ListNode[]} lists
 * @return {ListNode}
 */
var mergeKLists = function (lists) {
    const pq = new Heap((a, b) => a.val - b.val);
    lists.filter(head => head).forEach(head => pq.enqueue(head));
    const dummy = new ListNode();
    let cur = dummy;
    while (pq.size() > 0) {
        const node = pq.dequeue();
        cur.next = node;
        cur = cur.next;
        if (node.next) {
            pq.enqueue(node.next);
        }
    }
    return dummy.next;
};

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
