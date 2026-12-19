// NeetCode problem data (spec section 8): the NeetCode 250 of neetcode.io, and the three lists.
// NEETCODE_RAW is the NeetCode 250 in neetcode.io's own order, categories and problems; the lists keep that order.
// Line format: category|name|E/M/H|neetcode slug, plus |150 when the problem is also in the NeetCode 150.
// BLIND75 lists the slugs that are also in the Blind 75 list.

export type Difficulty = "E" | "M" | "H";
/** A NeetCode list (GLOSSARY). */
export type ListId = "nc75" | "nc150" | "nc250";

export interface Problem {
  /** Position in neetcode.io's NeetCode 250 order. */
  index: number;
  category: string;
  name: string;
  difficulty: Difficulty;
  slug: string;
  /** Also in the Blind 75 list. */
  blind: boolean;
  /** Also in the NeetCode 150. */
  in150: boolean;
  url: string;
}

export interface NeetCodeList {
  id: ListId;
  name: string;
  problems: readonly Problem[];
}

export const DIFFICULTY_NAME: Record<Difficulty, string> = { E: "Easy", M: "Medium", H: "Hard" };
/** Daily budget points (spec 6.4). */
export const POINTS: Record<Difficulty, number> = { E: 1, M: 2, H: 3 };

/** The categories in neetcode.io's NeetCode 250 order. */
export const CATEGORY_ORDER: readonly string[] = [
  "Arrays & Hashing", "Two Pointers", "Sliding Window", "Binary Search", "Linked List",
  "Stack", "Trees", "Tries", "Backtracking", "Heap / Priority Queue",
  "Graphs", "Advanced Graphs", "1-D Dynamic Programming", "2-D Dynamic Programming", "Greedy",
  "Intervals", "Bit Manipulation", "Math & Geometry",
];

const NEETCODE_RAW = `
Arrays & Hashing|Concatenation of Array|E|concatenation-of-array
Arrays & Hashing|Contains Duplicate|E|duplicate-integer|150
Arrays & Hashing|Valid Anagram|E|is-anagram|150
Arrays & Hashing|Two Sum|E|two-integer-sum|150
Arrays & Hashing|Longest Common Prefix|E|longest-common-prefix
Arrays & Hashing|Group Anagrams|M|anagram-groups|150
Arrays & Hashing|Remove Element|E|remove-element
Arrays & Hashing|Majority Element|E|majority-element
Arrays & Hashing|Design HashSet|E|design-hashset
Arrays & Hashing|Design HashMap|E|design-hashmap
Arrays & Hashing|Sort an Array|M|sort-an-array
Arrays & Hashing|Sort Colors|M|sort-colors
Arrays & Hashing|Top K Frequent Elements|M|top-k-elements-in-list|150
Arrays & Hashing|Encode and Decode Strings|M|string-encode-and-decode|150
Arrays & Hashing|Range Sum Query 2D Immutable|M|range-sum-query-2d-immutable
Arrays & Hashing|Product of Array Except Self|M|products-of-array-discluding-self|150
Arrays & Hashing|Valid Sudoku|M|valid-sudoku|150
Arrays & Hashing|Longest Consecutive Sequence|M|longest-consecutive-sequence|150
Arrays & Hashing|Best Time to Buy and Sell Stock II|M|best-time-to-buy-and-sell-stock-ii
Arrays & Hashing|Majority Element II|M|majority-element-ii
Arrays & Hashing|Subarray Sum Equals K|M|subarray-sum-equals-k
Arrays & Hashing|First Missing Positive|H|first-missing-positive
Two Pointers|Reverse String|E|reverse-string
Two Pointers|Valid Palindrome|E|is-palindrome|150
Two Pointers|Valid Palindrome II|E|valid-palindrome-ii
Two Pointers|Merge Strings Alternately|E|merge-strings-alternately
Two Pointers|Merge Sorted Array|E|merge-sorted-array
Two Pointers|Remove Duplicates From Sorted Array|E|remove-duplicates-from-sorted-array
Two Pointers|Two Sum II Input Array Is Sorted|M|two-integer-sum-ii|150
Two Pointers|3Sum|M|three-integer-sum|150
Two Pointers|4Sum|M|4sum
Two Pointers|Rotate Array|M|rotate-array
Two Pointers|Container With Most Water|M|max-water-container|150
Two Pointers|Boats to Save People|M|boats-to-save-people
Two Pointers|Trapping Rain Water|H|trapping-rain-water|150
Sliding Window|Contains Duplicate II|E|contains-duplicate-ii
Sliding Window|Best Time to Buy and Sell Stock|E|buy-and-sell-crypto|150
Sliding Window|Longest Substring Without Repeating Characters|M|longest-substring-without-duplicates|150
Sliding Window|Longest Repeating Character Replacement|M|longest-repeating-substring-with-replacement|150
Sliding Window|Permutation in String|M|permutation-string|150
Sliding Window|Minimum Size Subarray Sum|M|minimum-size-subarray-sum
Sliding Window|Find K Closest Elements|M|find-k-closest-elements
Sliding Window|Minimum Window Substring|H|minimum-window-with-characters|150
Sliding Window|Sliding Window Maximum|H|sliding-window-maximum|150
Binary Search|Binary Search|E|binary-search|150
Binary Search|Search Insert Position|E|search-insert-position
Binary Search|Guess Number Higher or Lower|E|guess-number-higher-or-lower
Binary Search|Sqrt(x)|E|sqrtx
Binary Search|Search a 2D Matrix|M|search-2d-matrix|150
Binary Search|Koko Eating Bananas|M|eating-bananas|150
Binary Search|Capacity to Ship Packages Within D Days|M|capacity-to-ship-packages-within-d-days
Binary Search|Find Minimum in Rotated Sorted Array|M|find-minimum-in-rotated-sorted-array|150
Binary Search|Search in Rotated Sorted Array|M|find-target-in-rotated-sorted-array|150
Binary Search|Search in Rotated Sorted Array II|M|search-in-rotated-sorted-array-ii
Binary Search|Time Based Key Value Store|M|time-based-key-value-store|150
Binary Search|Split Array Largest Sum|H|split-array-largest-sum
Binary Search|Median of Two Sorted Arrays|H|median-of-two-sorted-arrays|150
Binary Search|Find in Mountain Array|H|find-in-mountain-array
Linked List|Reverse Linked List|E|reverse-a-linked-list|150
Linked List|Merge Two Sorted Lists|E|merge-two-sorted-linked-lists|150
Linked List|Linked List Cycle|E|linked-list-cycle-detection|150
Linked List|Reorder List|M|reorder-linked-list|150
Linked List|Remove Nth Node From End of List|M|remove-node-from-end-of-linked-list|150
Linked List|Copy List With Random Pointer|M|copy-linked-list-with-random-pointer|150
Linked List|Add Two Numbers|M|add-two-numbers|150
Linked List|Find the Duplicate Number|M|find-duplicate-integer|150
Linked List|Reverse Linked List II|M|reverse-linked-list-ii
Linked List|Design Circular Queue|M|design-circular-queue
Linked List|LRU Cache|M|lru-cache|150
Linked List|LFU Cache|H|lfu-cache
Linked List|Merge K Sorted Lists|H|merge-k-sorted-linked-lists|150
Linked List|Reverse Nodes in K Group|H|reverse-nodes-in-k-group|150
Stack|Baseball Game|E|baseball-game
Stack|Valid Parentheses|E|validate-parentheses|150
Stack|Implement Stack Using Queues|E|implement-stack-using-queues
Stack|Implement Queue using Stacks|E|implement-queue-using-stacks
Stack|Min Stack|M|minimum-stack|150
Stack|Evaluate Reverse Polish Notation|M|evaluate-reverse-polish-notation|150
Stack|Asteroid Collision|M|asteroid-collision
Stack|Daily Temperatures|M|daily-temperatures|150
Stack|Online Stock Span|M|online-stock-span
Stack|Car Fleet|M|car-fleet|150
Stack|Simplify Path|M|simplify-path
Stack|Decode String|M|decode-string
Stack|Maximum Frequency Stack|H|maximum-frequency-stack
Stack|Largest Rectangle in Histogram|H|largest-rectangle-in-histogram|150
Trees|Binary Tree Inorder Traversal|E|binary-tree-inorder-traversal
Trees|Binary Tree Preorder Traversal|E|binary-tree-preorder-traversal
Trees|Binary Tree Postorder Traversal|E|binary-tree-postorder-traversal
Trees|Invert Binary Tree|E|invert-a-binary-tree|150
Trees|Maximum Depth of Binary Tree|E|depth-of-binary-tree|150
Trees|Diameter of Binary Tree|E|binary-tree-diameter|150
Trees|Balanced Binary Tree|E|balanced-binary-tree|150
Trees|Same Tree|E|same-binary-tree|150
Trees|Subtree of Another Tree|E|subtree-of-a-binary-tree|150
Trees|Lowest Common Ancestor of a Binary Search Tree|M|lowest-common-ancestor-in-binary-search-tree|150
Trees|Insert into a Binary Search Tree|M|insert-into-a-binary-search-tree
Trees|Delete Node in a BST|M|delete-node-in-a-bst
Trees|Binary Tree Level Order Traversal|M|level-order-traversal-of-binary-tree|150
Trees|Binary Tree Right Side View|M|binary-tree-right-side-view|150
Trees|Construct Quad Tree|M|construct-quad-tree
Trees|Count Good Nodes in Binary Tree|M|count-good-nodes-in-binary-tree|150
Trees|Validate Binary Search Tree|M|valid-binary-search-tree|150
Trees|Kth Smallest Element in a BST|M|kth-smallest-integer-in-bst|150
Trees|Construct Binary Tree from Preorder and Inorder Traversal|M|binary-tree-from-preorder-and-inorder-traversal|150
Trees|House Robber III|M|house-robber-iii
Trees|Delete Leaves With a Given Value|M|delete-leaves-with-a-given-value
Trees|Binary Tree Maximum Path Sum|H|binary-tree-maximum-path-sum|150
Trees|Serialize and Deserialize Binary Tree|H|serialize-and-deserialize-binary-tree|150
Tries|Implement Trie Prefix Tree|M|implement-prefix-tree|150
Tries|Design Add and Search Words Data Structure|M|design-word-search-data-structure|150
Tries|Extra Characters in a String|M|extra-characters-in-a-string
Tries|Word Search II|H|search-for-word-ii|150
Backtracking|Sum of All Subsets XOR Total|E|sum-of-all-subset-xor-totals
Backtracking|Subsets|M|subsets|150
Backtracking|Combination Sum|M|combination-target-sum|150
Backtracking|Combination Sum II|M|combination-target-sum-ii|150
Backtracking|Combinations|M|combinations
Backtracking|Permutations|M|permutations|150
Backtracking|Subsets II|M|subsets-ii|150
Backtracking|Permutations II|M|permutations-ii
Backtracking|Generate Parentheses|M|generate-parentheses|150
Backtracking|Word Search|M|search-for-word|150
Backtracking|Palindrome Partitioning|M|palindrome-partitioning|150
Backtracking|Letter Combinations of a Phone Number|M|combinations-of-a-phone-number|150
Backtracking|Matchsticks to Square|M|matchsticks-to-square
Backtracking|Partition to K Equal Sum Subsets|M|partition-to-k-equal-sum-subsets
Backtracking|N Queens|H|n-queens|150
Backtracking|N Queens II|H|n-queens-ii
Backtracking|Word Break II|H|word-break-ii
Heap / Priority Queue|Kth Largest Element in a Stream|E|kth-largest-integer-in-a-stream|150
Heap / Priority Queue|Last Stone Weight|E|last-stone-weight|150
Heap / Priority Queue|K Closest Points to Origin|M|k-closest-points-to-origin|150
Heap / Priority Queue|Kth Largest Element in an Array|M|kth-largest-element-in-an-array|150
Heap / Priority Queue|Task Scheduler|M|task-scheduling|150
Heap / Priority Queue|Design Twitter|M|design-twitter-feed|150
Heap / Priority Queue|Single Threaded CPU|M|single-threaded-cpu
Heap / Priority Queue|Reorganize String|M|reorganize-string
Heap / Priority Queue|Longest Happy String|M|longest-happy-string
Heap / Priority Queue|Car Pooling|M|car-pooling
Heap / Priority Queue|Find Median From Data Stream|H|find-median-in-a-data-stream|150
Heap / Priority Queue|IPO|H|ipo
Graphs|Island Perimeter|E|island-perimeter
Graphs|Verifying an Alien Dictionary|E|verifying-an-alien-dictionary
Graphs|Find the Town Judge|E|find-the-town-judge
Graphs|Number of Islands|M|count-number-of-islands|150
Graphs|Max Area of Island|M|max-area-of-island|150
Graphs|Clone Graph|M|clone-graph|150
Graphs|Walls and Gates|M|islands-and-treasure|150
Graphs|Rotting Oranges|M|rotting-fruit|150
Graphs|Pacific Atlantic Water Flow|M|pacific-atlantic-water-flow|150
Graphs|Surrounded Regions|M|surrounded-regions|150
Graphs|Open the Lock|M|open-the-lock
Graphs|Course Schedule|M|course-schedule|150
Graphs|Course Schedule II|M|course-schedule-ii|150
Graphs|Graph Valid Tree|M|valid-tree|150
Graphs|Course Schedule IV|M|course-schedule-iv
Graphs|Number of Connected Components in an Undirected Graph|M|count-connected-components|150
Graphs|Redundant Connection|M|redundant-connection|150
Graphs|Accounts Merge|M|accounts-merge
Graphs|Evaluate Division|M|evaluate-division
Graphs|Minimum Height Trees|M|minimum-height-trees
Graphs|Word Ladder|H|word-ladder|150
Advanced Graphs|Path with Minimum Effort|M|path-with-minimum-effort
Advanced Graphs|Network Delay Time|M|network-delay-time|150
Advanced Graphs|Reconstruct Itinerary|H|reconstruct-flight-path|150
Advanced Graphs|Min Cost to Connect All Points|M|min-cost-to-connect-points|150
Advanced Graphs|Swim in Rising Water|H|swim-in-rising-water|150
Advanced Graphs|Alien Dictionary|H|foreign-dictionary|150
Advanced Graphs|Cheapest Flights Within K Stops|M|cheapest-flight-path|150
Advanced Graphs|Find Critical and Pseudo Critical Edges in Minimum Spanning Tree|H|find-critical-and-pseudo-critical-edges-in-minimum-spanning-tree
Advanced Graphs|Build a Matrix With Conditions|H|build-a-matrix-with-conditions
Advanced Graphs|Greatest Common Divisor Traversal|H|greatest-common-divisor-traversal
1-D Dynamic Programming|Climbing Stairs|E|climbing-stairs|150
1-D Dynamic Programming|Min Cost Climbing Stairs|E|min-cost-climbing-stairs|150
1-D Dynamic Programming|N-th Tribonacci Number|E|n-th-tribonacci-number
1-D Dynamic Programming|House Robber|M|house-robber|150
1-D Dynamic Programming|House Robber II|M|house-robber-ii|150
1-D Dynamic Programming|Longest Palindromic Substring|M|longest-palindromic-substring|150
1-D Dynamic Programming|Palindromic Substrings|M|palindromic-substrings|150
1-D Dynamic Programming|Decode Ways|M|decode-ways|150
1-D Dynamic Programming|Coin Change|M|coin-change|150
1-D Dynamic Programming|Maximum Product Subarray|M|maximum-product-subarray|150
1-D Dynamic Programming|Word Break|M|word-break|150
1-D Dynamic Programming|Longest Increasing Subsequence|M|longest-increasing-subsequence|150
1-D Dynamic Programming|Partition Equal Subset Sum|M|partition-equal-subset-sum|150
1-D Dynamic Programming|Combination Sum IV|M|combination-sum-iv
1-D Dynamic Programming|Perfect Squares|M|perfect-squares
1-D Dynamic Programming|Integer Break|M|integer-break
1-D Dynamic Programming|Stone Game III|H|stone-game-iii
2-D Dynamic Programming|Unique Paths|M|count-paths|150
2-D Dynamic Programming|Unique Paths II|M|unique-paths-ii
2-D Dynamic Programming|Minimum Path Sum|M|minimum-path-sum
2-D Dynamic Programming|Longest Common Subsequence|M|longest-common-subsequence|150
2-D Dynamic Programming|Last Stone Weight II|M|last-stone-weight-ii
2-D Dynamic Programming|Best Time to Buy and Sell Stock with Cooldown|M|buy-and-sell-crypto-with-cooldown|150
2-D Dynamic Programming|Coin Change II|M|coin-change-ii|150
2-D Dynamic Programming|Target Sum|M|target-sum|150
2-D Dynamic Programming|Interleaving String|M|interleaving-string|150
2-D Dynamic Programming|Stone Game|M|stone-game
2-D Dynamic Programming|Stone Game II|M|stone-game-ii
2-D Dynamic Programming|Longest Increasing Path in a Matrix|H|longest-increasing-path-in-matrix|150
2-D Dynamic Programming|Distinct Subsequences|H|count-subsequences|150
2-D Dynamic Programming|Edit Distance|M|edit-distance|150
2-D Dynamic Programming|Burst Balloons|H|burst-balloons|150
2-D Dynamic Programming|Regular Expression Matching|H|regular-expression-matching|150
Greedy|Lemonade Change|E|lemonade-change
Greedy|Maximum Subarray|M|maximum-subarray|150
Greedy|Maximum Sum Circular Subarray|M|maximum-sum-circular-subarray
Greedy|Longest Turbulent Subarray|M|longest-turbulent-subarray
Greedy|Jump Game|M|jump-game|150
Greedy|Jump Game II|M|jump-game-ii|150
Greedy|Jump Game VII|M|jump-game-vii
Greedy|Gas Station|M|gas-station|150
Greedy|Hand of Straights|M|hand-of-straights|150
Greedy|Dota2 Senate|M|dota2-senate
Greedy|Merge Triplets to Form Target Triplet|M|merge-triplets-to-form-target|150
Greedy|Partition Labels|M|partition-labels|150
Greedy|Valid Parenthesis String|M|valid-parenthesis-string|150
Greedy|Candy|H|candy
Intervals|Insert Interval|M|insert-new-interval|150
Intervals|Merge Intervals|M|merge-intervals|150
Intervals|Non Overlapping Intervals|M|non-overlapping-intervals|150
Intervals|Meeting Rooms|E|meeting-schedule|150
Intervals|Meeting Rooms II|M|meeting-schedule-ii|150
Intervals|Meeting Rooms III|H|meeting-rooms-iii
Intervals|Minimum Interval to Include Each Query|H|minimum-interval-including-query|150
Bit Manipulation|Single Number|E|single-number|150
Bit Manipulation|Number of 1 Bits|E|number-of-one-bits|150
Bit Manipulation|Counting Bits|E|counting-bits|150
Bit Manipulation|Add Binary|E|add-binary
Bit Manipulation|Reverse Bits|E|reverse-bits|150
Bit Manipulation|Missing Number|E|missing-number|150
Bit Manipulation|Sum of Two Integers|M|sum-of-two-integers|150
Bit Manipulation|Reverse Integer|M|reverse-integer|150
Bit Manipulation|Bitwise AND of Numbers Range|M|bitwise-and-of-numbers-range
Bit Manipulation|Minimum Array End|M|minimum-array-end
Math & Geometry|Excel Sheet Column Title|E|excel-sheet-column-title
Math & Geometry|Greatest Common Divisor of Strings|E|greatest-common-divisor-of-strings
Math & Geometry|Insert Greatest Common Divisors in Linked List|M|insert-greatest-common-divisors-in-linked-list
Math & Geometry|Transpose Matrix|E|transpose-matrix
Math & Geometry|Rotate Image|M|rotate-matrix|150
Math & Geometry|Spiral Matrix|M|spiral-matrix|150
Math & Geometry|Set Matrix Zeroes|M|set-zeroes-in-matrix|150
Math & Geometry|Happy Number|E|non-cyclical-number|150
Math & Geometry|Plus One|E|plus-one|150
Math & Geometry|Roman to Integer|E|roman-to-integer
Math & Geometry|Pow(x, n)|M|pow-x-n|150
Math & Geometry|Multiply Strings|M|multiply-strings|150
Math & Geometry|Detect Squares|M|count-squares|150
`;

export const BLIND75: ReadonlySet<string> = new Set(`
duplicate-integer is-anagram two-integer-sum anagram-groups top-k-elements-in-list
string-encode-and-decode products-of-array-discluding-self longest-consecutive-sequence
is-palindrome three-integer-sum max-water-container
buy-and-sell-crypto longest-substring-without-duplicates longest-repeating-substring-with-replacement minimum-window-with-characters
find-minimum-in-rotated-sorted-array find-target-in-rotated-sorted-array
reverse-a-linked-list merge-two-sorted-linked-lists linked-list-cycle-detection reorder-linked-list
remove-node-from-end-of-linked-list merge-k-sorted-linked-lists
validate-parentheses
invert-a-binary-tree depth-of-binary-tree same-binary-tree subtree-of-a-binary-tree
lowest-common-ancestor-in-binary-search-tree level-order-traversal-of-binary-tree valid-binary-search-tree
kth-smallest-integer-in-bst binary-tree-from-preorder-and-inorder-traversal binary-tree-maximum-path-sum
serialize-and-deserialize-binary-tree
implement-prefix-tree design-word-search-data-structure search-for-word-ii
combination-target-sum search-for-word
find-median-in-a-data-stream
count-number-of-islands clone-graph pacific-atlantic-water-flow course-schedule valid-tree count-connected-components
foreign-dictionary
climbing-stairs house-robber house-robber-ii longest-palindromic-substring palindromic-substrings decode-ways
coin-change maximum-product-subarray word-break longest-increasing-subsequence
count-paths longest-common-subsequence
maximum-subarray jump-game
insert-new-interval merge-intervals non-overlapping-intervals meeting-schedule meeting-schedule-ii
number-of-one-bits counting-bits reverse-bits missing-number sum-of-two-integers
rotate-matrix spiral-matrix set-zeroes-in-matrix
`.trim().split(/\s+/));

export function problemUrl(slug: string): string {
  return "https://neetcode.io/problems/" + slug + "/question";
}

/** All 250 problems, in neetcode.io's order. */
export const PROBLEMS: readonly Problem[] = NEETCODE_RAW.trim()
  .split("\n")
  .map((line, index): Problem => {
    const [category, name, d, slug, flag] = line.split("|");
    return {
      index,
      category,
      name,
      difficulty: d as Difficulty,
      slug,
      blind: BLIND75.has(slug),
      in150: flag === "150",
      url: problemUrl(slug),
    };
  });

/** Every known slug. A Set, so keys like "constructor" never match by accident. */
export const SLUGS: ReadonlySet<string> = new Set(PROBLEMS.map((p) => p.slug));

export const PROBLEM_BY_SLUG: ReadonlyMap<string, Problem> = new Map(PROBLEMS.map((p) => [p.slug, p]));

/** The NeetCode lists, smallest first. One solve counts in every list that holds the problem. */
export const LISTS: readonly NeetCodeList[] = [
  { id: "nc75", name: "NeetCode 75", problems: PROBLEMS.filter((p) => p.blind) },
  { id: "nc150", name: "NeetCode 150", problems: PROBLEMS.filter((p) => p.in150) },
  { id: "nc250", name: "NeetCode 250", problems: PROBLEMS },
];

/** The list a new learner (and a save from before the lists) starts on. */
export const DEFAULT_LIST: ListId = "nc250";

export const listById = (id: ListId): NeetCodeList => LISTS.find((l) => l.id === id)!;

