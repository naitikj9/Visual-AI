"""Topic taxonomy for VisualAI subjects, in teaching order."""
import re
from typing import Optional

CURRICULUM: dict[str, list[str]] = {
    "dsa": ["arrays", "strings", "hashing", "two pointers", "sliding window", "stacks",
            "queues", "linked lists", "recursion", "sorting", "binary search", "trees",
            "binary search trees", "heaps", "graphs", "graph traversal", "backtracking",
            "greedy", "dynamic programming", "tries", "bit manipulation", "complexity analysis"],
    "dbms": ["er modelling", "relational model", "keys and constraints", "relational algebra",
             "sql basics", "joins", "subqueries", "aggregation", "views", "normalisation",
             "indexing", "query processing", "transactions", "acid properties",
             "concurrency control", "locking", "deadlocks", "recovery", "storage", "nosql basics"],
}

ALIASES: dict[str, dict[str, str]] = {
    "dsa": {
        "array": "arrays", "string": "strings",
        "hash map": "hashing", "hashmap": "hashing", "hash table": "hashing", "hashtable": "hashing",
        "two pointer": "two pointers",
        "stack": "stacks", "queue": "queues", "deque": "queues",
        "linked list": "linked lists", "linkedlist": "linked lists",
        "recursive": "recursion",
        "quicksort": "sorting", "quick sort": "sorting", "mergesort": "sorting",
        "merge sort": "sorting", "bubble sort": "sorting", "insertion sort": "sorting",
        "bst": "binary search trees", "binary search tree": "binary search trees",
        "tree": "trees", "binary tree": "trees", "avl": "trees",
        "heap": "heaps", "priority queue": "heaps",
        "graph": "graphs", "dijkstra": "graphs", "topological sort": "graphs",
        "bfs": "graph traversal", "dfs": "graph traversal",
        "breadth first search": "graph traversal", "depth first search": "graph traversal",
        "dp": "dynamic programming", "memoization": "dynamic programming", "memoisation": "dynamic programming",
        "trie": "tries", "prefix tree": "tries",
        "bitwise": "bit manipulation", "bitmask": "bit manipulation", "xor": "bit manipulation",
        "big o": "complexity analysis", "big-o": "complexity analysis",
        "time complexity": "complexity analysis", "space complexity": "complexity analysis",
    },
    "dbms": {
        "er diagram": "er modelling", "er model": "er modelling", "er modeling": "er modelling",
        "entity relationship": "er modelling",
        "relation": "relational model", "tuple": "relational model",
        "primary key": "keys and constraints", "foreign key": "keys and constraints",
        "candidate key": "keys and constraints", "constraint": "keys and constraints",
        "sql": "sql basics", "select": "sql basics", "ddl": "sql basics", "dml": "sql basics",
        "join": "joins", "inner join": "joins", "outer join": "joins",
        "left join": "joins", "right join": "joins", "cross join": "joins",
        "subquery": "subqueries", "nested query": "subqueries",
        "group by": "aggregation", "having": "aggregation", "aggregate": "aggregation",
        "view": "views", "materialized view": "views",
        "normalization": "normalisation", "normal form": "normalisation",
        "1nf": "normalisation", "2nf": "normalisation", "3nf": "normalisation", "bcnf": "normalisation",
        "index": "indexing", "b-tree": "indexing", "b+ tree": "indexing", "b tree": "indexing",
        "query optimization": "query processing", "query optimisation": "query processing",
        "query plan": "query processing", "query execution": "query processing",
        "transaction": "transactions",
        "acid": "acid properties", "atomicity": "acid properties",
        "durability": "acid properties", "isolation level": "concurrency control",
        "serializability": "concurrency control", "mvcc": "concurrency control",
        "lock": "locking", "2pl": "locking", "two-phase locking": "locking", "two phase locking": "locking",
        "deadlock": "deadlocks",
        "rollback": "recovery", "redo": "recovery", "undo": "recovery",
        "write-ahead": "recovery", "wal": "recovery", "checkpoint": "recovery",
        "buffer": "storage", "disk": "storage", "page": "storage",
        "nosql": "nosql basics", "mongodb": "nosql basics", "document store": "nosql basics", "key-value": "nosql basics",
    },
}

def _contains(term: str, text: str) -> bool:
    return re.search(r"(?<![a-z0-9])" + re.escape(term) + r"(?![a-z0-9])", text) is not None

def detect_topic(subject: str, text: str) -> Optional[str]:
    """Deterministic keyword/alias match against CURRICULUM[subject]. Never guesses."""
    topics = CURRICULUM.get(subject)
    if not topics or not text:
        return None
    t = text.lower()
    for topic in sorted(topics, key=len, reverse=True):
        if _contains(topic, t):
            return topic
    for alias, topic in sorted(ALIASES.get(subject, {}).items(), key=lambda kv: len(kv[0]), reverse=True):
        if _contains(alias, t):
            return topic
    return None
