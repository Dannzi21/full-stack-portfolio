import {DatabaseSync} from 'node:sqlite'
import {seed,change,projects,type Data,type Project,type Command} from './core.ts'

export class Conflict extends Error {}
export class PortfolioStore {
  db:DatabaseSync
  constructor(path:string) {
    this.db=new DatabaseSync(path)
    this.db.exec(`
      PRAGMA journal_mode=WAL;
      PRAGMA busy_timeout=2500;
      CREATE TABLE IF NOT EXISTS workspace(
        name TEXT PRIMARY KEY, revision INTEGER NOT NULL,
        document TEXT NOT NULL CHECK(json_valid(document))
      );
      CREATE TABLE IF NOT EXISTS activity(
        name TEXT NOT NULL REFERENCES workspace(name),
        revision INTEGER NOT NULL, action TEXT NOT NULL, created INTEGER NOT NULL,
        PRIMARY KEY(name,revision)
      );
    `)
    const initial=seed()
    const insert=this.db.prepare('INSERT OR IGNORE INTO workspace VALUES (?,0,?)')
    for(const key of projects)insert.run(key,JSON.stringify(initial[key]))
  }
  read(key:Project){
    const row=this.db.prepare('SELECT revision,document FROM workspace WHERE name=?').get(key)!
    return {version:row.revision as number,data:JSON.parse(String(row.document))}
  }
  write(key:Project,version:number,command:Command){
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const before=this.read(key)
      if(before.version!==version)throw new Conflict('Another tab made a change. Review the latest data and try again.')
      const next=change({[key]:before.data} as Data,key,command)[key]
      const json=JSON.stringify(next)
      if(Buffer.byteLength(json)>2000000)throw new Error('Demo limit reached. Reset this project to continue.')
      this.db.prepare('UPDATE workspace SET revision=revision+1,document=? WHERE name=?').run(json,key)
      this.db.prepare('INSERT INTO activity VALUES(?,?,?,?)').run(key,version+1,command.action,Date.now())
      this.db.exec('COMMIT')
      return {version:version+1,data:next}
    }catch(e){this.db.exec('ROLLBACK');throw e}
  }
}
